import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  SAMPLE_CANONS,
  SAMPLE_EVALUATIONS,
  SAMPLE_INTEGRATIONS,
  SAMPLE_PROJECTS,
  SAMPLE_RULES,
} from '../data/sampleWorkspace';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  type AuditEvent,
  type AuditResourceType,
  type Canon,
  type EnforcementMode,
  type Evaluation,
  type EvaluationSummary,
  type Finding,
  type Integration,
  type IntegrationPolicy,
  type IntegrationProvider,
  type IntegrationStatus,
  type LifecycleStatus,
  type MachineConfig,
  type OverallResult,
  type Project,
  type ProjectCanon,
  type ResolutionStatus,
  type Rule,
  type RuleVersion,
  type TargetType,
  type UserProfile,
  type Workspace,
} from '../types/canon';

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function makeSlug(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.SLUG_MAX);
  return cleaned.length >= 2 ? cleaned : `ws-${Date.now().toString(36)}`;
}

export function bumpSemver(version: string, bump: 'patch' | 'minor' | 'major'): string {
  const parts = version.split('.').map((n) => Number.parseInt(n, 10));
  const [maj, min, pat] = [
    Number.isFinite(parts[0]) ? parts[0] : 1,
    Number.isFinite(parts[1]) ? parts[1] : 0,
    Number.isFinite(parts[2]) ? parts[2] : 0,
  ];
  if (bump === 'major') return `${maj + 1}.0.0`;
  if (bump === 'minor') return `${maj}.${min + 1}.0`;
  return `${maj}.${min}.${pat + 1}`;
}

function sanitizeMachineConfig(cfg?: MachineConfig): MachineConfig | undefined {
  if (!cfg) return undefined;
  const out: MachineConfig = {};
  if (cfg.fileGlob?.trim()) out.fileGlob = clampStr(cfg.fileGlob, 120);
  if (cfg.forbiddenPattern?.trim()) out.forbiddenPattern = clampStr(cfg.forbiddenPattern, 300);
  if (cfg.requiredPattern?.trim()) out.requiredPattern = clampStr(cfg.requiredPattern, 300);
  if (cfg.checkType?.trim()) out.checkType = clampStr(cfg.checkType, 64);
  if (typeof cfg.minConfidence === 'number' && Number.isFinite(cfg.minConfidence)) {
    out.minConfidence = Math.max(0, Math.min(1, cfg.minConfidence));
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const payload = {
      uid: user.uid,
      email: clampStr(user.email || 'user@example.com', 254),
      displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Engineer', 120),
      ...(user.photoURL ? { photoUrl: clampStr(user.photoURL, 512) } : {}),
      seeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateActiveWorkspace(uid: string, workspaceId: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeWorkspaceId: clampStr(workspaceId, BLUEPRINT_LIMITS.ID_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listWorkspaces(uid: string): Promise<Workspace[]> {
  const path = 'workspaces';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Workspace);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createWorkspace(
  user: User,
  name: string,
  description = ''
): Promise<Workspace> {
  const wsId = makeId('ws');
  const path = `workspaces/${wsId}`;
  try {
    const payload = {
      id: wsId,
      name: clampStr(name, BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX) || 'Engineering Workspace',
      slug: makeSlug(name),
      description: clampStr(description, BLUEPRINT_LIMITS.WORKSPACE_DESC_MAX),
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'workspaces', wsId), payload);
    await setDoc(doc(db, 'workspaces', wsId, 'members', user.uid), {
      uid: user.uid,
      workspaceId: wsId,
      displayName: clampStr(user.displayName || user.email || 'Owner', 120),
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    await logAuditEvent(wsId, user, 'workspace.created', 'Workspace', wsId, `Created workspace "${payload.name}"`);
    await updateActiveWorkspace(user.uid, wsId);
    const created = await getDoc(doc(db, 'workspaces', wsId));
    return created.data() as Workspace;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function logAuditEvent(
  workspaceId: string,
  user: User,
  action: string,
  resourceType: AuditResourceType,
  resourceId: string,
  summary: string
): Promise<void> {
  const eventId = makeId('evt');
  const path = `workspaces/${workspaceId}/auditEvents/${eventId}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'auditEvents', eventId), {
      id: eventId,
      workspaceId,
      ownerId: user.uid,
      actorId: user.uid,
      actorName: clampStr(user.displayName || user.email || 'Engineer', 120),
      action: clampStr(action, 80),
      resourceType,
      resourceId: clampStr(resourceId, BLUEPRINT_LIMITS.ID_MAX),
      summary: clampStr(summary, BLUEPRINT_LIMITS.SUMMARY_MAX),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function initializeSampleWorkspace(user: User): Promise<Workspace> {
  const wsId = makeId('ws');
  const actorName = clampStr(user.displayName || user.email || 'Staff Engineer', 120);

  try {
    // 1. Create workspace root first
    await setDoc(doc(db, 'workspaces', wsId), {
      id: wsId,
      name: 'Northstar Core Engineering',
      slug: 'northstar-core',
      description:
        'Production backend, security, and data governance standards for Northstar platform services.',
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2. Member + Projects + Canons + Integrations
    const batch2 = writeBatch(db);
    batch2.set(doc(db, 'workspaces', wsId, 'members', user.uid), {
      uid: user.uid,
      workspaceId: wsId,
      displayName: actorName,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    for (const p of SAMPLE_PROJECTS) {
      batch2.set(doc(db, 'workspaces', wsId, 'projects', p.id), {
        ...p,
        workspaceId: wsId,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const c of SAMPLE_CANONS) {
      const ruleCount = SAMPLE_RULES.filter((r) => r.canonId === c.id).length;
      batch2.set(doc(db, 'workspaces', wsId, 'canons', c.id), {
        ...c,
        workspaceId: wsId,
        ownerId: user.uid,
        ruleCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const i of SAMPLE_INTEGRATIONS) {
      batch2.set(doc(db, 'workspaces', wsId, 'integrations', i.id), {
        ...i,
        workspaceId: wsId,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch2.commit();

    // 3. Rules + ProjectCanon assignments + Evaluations
    const batch3 = writeBatch(db);
    for (const r of SAMPLE_RULES) {
      const cleanCfg = sanitizeMachineConfig(r.machineConfig);
      batch3.set(doc(db, 'workspaces', wsId, 'canons', r.canonId, 'rules', r.id), {
        id: r.id,
        workspaceId: wsId,
        canonId: r.canonId,
        ownerId: user.uid,
        code: r.code,
        name: r.name,
        description: r.description,
        rationale: r.rationale,
        category: r.category,
        severity: r.severity,
        evaluationMethod: r.evaluationMethod,
        scope: r.scope,
        status: r.status,
        version: r.version,
        criteria: r.criteria,
        compliantExample: r.compliantExample,
        nonCompliantExample: r.nonCompliantExample,
        ...(cleanCfg ? { machineConfig: cleanCfg } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const assignments: Array<{
      id: string;
      projectId: string;
      canonId: string;
      pinnedVersion: string;
      enforcementMode: EnforcementMode;
      enabled: boolean;
    }> = [
      {
        id: 'pc_pay_sec',
        projectId: 'proj_payments_api',
        canonId: 'canon_api_security',
        pinnedVersion: '1.4.0',
        enforcementMode: 'Blocking',
        enabled: true,
      },
      {
        id: 'pc_pay_db',
        projectId: 'proj_payments_api',
        canonId: 'canon_db_design',
        pinnedVersion: '1.2.0',
        enforcementMode: 'Blocking',
        enabled: true,
      },
      {
        id: 'pc_id_sec',
        projectId: 'proj_identity_gateway',
        canonId: 'canon_api_security',
        pinnedVersion: '1.4.0',
        enforcementMode: 'Blocking',
        enabled: true,
      },
      {
        id: 'pc_id_be',
        projectId: 'proj_identity_gateway',
        canonId: 'canon_backend_eng',
        pinnedVersion: '2.1.0',
        enforcementMode: 'Advisory',
        enabled: true,
      },
      {
        id: 'pc_led_db',
        projectId: 'proj_ledger_worker',
        canonId: 'canon_db_design',
        pinnedVersion: '1.2.0',
        enforcementMode: 'Blocking',
        enabled: true,
      },
    ];

    for (const a of assignments) {
      batch3.set(doc(db, 'workspaces', wsId, 'projectCanons', a.id), {
        ...a,
        workspaceId: wsId,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const ev of SAMPLE_EVALUATIONS) {
      const summary: EvaluationSummary = {
        passed: ev.findings.filter((f) => f.result === 'Pass').length,
        failed: ev.findings.filter((f) => f.result === 'Fail').length,
        warnings: ev.findings.filter((f) => f.result === 'Warning').length,
        notApplicable: ev.findings.filter((f) => f.result === 'Not Applicable').length,
        unableToEvaluate: ev.findings.filter((f) => f.result === 'Unable to Evaluate').length,
        totalRules: ev.findings.length,
      };
      batch3.set(doc(db, 'workspaces', wsId, 'evaluations', ev.id), {
        id: ev.id,
        workspaceId: wsId,
        ownerId: user.uid,
        projectId: ev.projectId,
        projectName: ev.projectName,
        target: ev.target,
        targetType: ev.targetType,
        overallResult: ev.overallResult,
        status: 'Completed',
        canonVersions: ev.canonVersions,
        summary,
        durationMs: ev.durationMs,
        startedAt: serverTimestamp(),
        completedAt: serverTimestamp(),
      });
    }
    await batch3.commit();

    // 4. RuleVersions + Findings + AuditEvents + Mark user seeded
    const batch4 = writeBatch(db);
    for (const r of SAMPLE_RULES) {
      const verId = makeId('ver');
      batch4.set(
        doc(db, 'workspaces', wsId, 'canons', r.canonId, 'rules', r.id, 'versions', verId),
        {
          id: verId,
          workspaceId: wsId,
          canonId: r.canonId,
          ruleId: r.id,
          ownerId: user.uid,
          version: r.version,
          changeSummary: 'Published baseline standard rule.',
          severity: r.severity,
          status: r.status,
          snapshotName: r.name,
          snapshotDescription: r.description,
          authorName: actorName,
          createdAt: serverTimestamp(),
        }
      );
    }

    for (const ev of SAMPLE_EVALUATIONS) {
      for (const f of ev.findings) {
        batch4.set(doc(db, 'workspaces', wsId, 'evaluations', ev.id, 'findings', f.id), {
          id: f.id,
          workspaceId: wsId,
          ownerId: user.uid,
          evaluationId: ev.id,
          projectId: ev.projectId,
          ruleId: f.ruleId,
          ruleCode: f.ruleCode,
          ruleName: f.ruleName,
          ruleVersion: f.ruleVersion,
          result: f.result,
          severity: f.severity,
          evaluationMethod: f.evaluationMethod,
          ...(typeof f.confidence === 'number' ? { confidence: f.confidence } : {}),
          explanation: f.explanation,
          evidence: f.evidence,
          location: f.location,
          remediation: f.remediation,
          resolutionStatus: f.resolutionStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const seedAudit: Array<{
      action: string;
      resourceType: AuditResourceType;
      resourceId: string;
      summary: string;
    }> = [
      {
        action: 'workspace.initialized',
        resourceType: 'Workspace',
        resourceId: wsId,
        summary: 'Initialized Northstar Core Engineering governance workspace with 3 baseline Canons.',
      },
      {
        action: 'canon.assigned',
        resourceType: 'ProjectCanon',
        resourceId: 'pc_pay_sec',
        summary: 'Pinned API Security Standard v1.4.0 (Blocking) to payments-api.',
      },
      {
        action: 'evaluation.completed',
        resourceType: 'Evaluation',
        resourceId: 'eval_pr_418',
        summary: 'Evaluated PR #418 on identity-gateway: 1 Critical failure (SEC-004), 1 warning.',
      },
    ];

    for (const evt of seedAudit) {
      const evtId = makeId('evt');
      batch4.set(doc(db, 'workspaces', wsId, 'auditEvents', evtId), {
        id: evtId,
        workspaceId: wsId,
        ownerId: user.uid,
        actorId: user.uid,
        actorName,
        action: evt.action,
        resourceType: evt.resourceType,
        resourceId: evt.resourceId,
        summary: evt.summary,
        timestamp: serverTimestamp(),
      });
    }

    batch4.update(doc(db, 'users', user.uid), {
      activeWorkspaceId: wsId,
      seeded: true,
      updatedAt: serverTimestamp(),
    });

    await batch4.commit();
    const created = await getDoc(doc(db, 'workspaces', wsId));
    return created.data() as Workspace;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${wsId}`);
  }
}

export interface WorkspaceBundle {
  projects: Project[];
  canons: Canon[];
  rulesByCanon: Record<string, Rule[]>;
  projectCanons: ProjectCanon[];
  evaluations: Evaluation[];
  findingsByEval: Record<string, Finding[]>;
  integrations: Integration[];
  auditEvents: AuditEvent[];
}

export async function loadWorkspaceBundle(workspaceId: string): Promise<WorkspaceBundle> {
  const basePath = `workspaces/${workspaceId}`;
  try {
    const [projSnap, canonSnap, pcSnap, evalSnap, intSnap, auditSnap] = await Promise.all([
      getDocs(query(collection(db, `${basePath}/projects`), where('workspaceId', '==', workspaceId), limit(50))),
      getDocs(query(collection(db, `${basePath}/canons`), where('workspaceId', '==', workspaceId), limit(50))),
      getDocs(query(collection(db, `${basePath}/projectCanons`), where('workspaceId', '==', workspaceId), limit(100))),
      getDocs(query(collection(db, `${basePath}/evaluations`), where('workspaceId', '==', workspaceId), orderBy('startedAt', 'desc'), limit(25))),
      getDocs(query(collection(db, `${basePath}/integrations`), where('workspaceId', '==', workspaceId), limit(25))),
      getDocs(query(collection(db, `${basePath}/auditEvents`), where('workspaceId', '==', workspaceId), orderBy('timestamp', 'desc'), limit(60))),
    ]);

    const projects = projSnap.docs.map((d) => d.data() as Project);
    const canons = canonSnap.docs.map((d) => d.data() as Canon);
    const projectCanons = pcSnap.docs.map((d) => d.data() as ProjectCanon);
    const evaluations = evalSnap.docs.map((d) => d.data() as Evaluation);
    const integrations = intSnap.docs.map((d) => d.data() as Integration);
    const auditEvents = auditSnap.docs.map((d) => d.data() as AuditEvent);

    const rulesByCanon: Record<string, Rule[]> = {};
    await Promise.all(
      canons.map(async (c) => {
        const rSnap = await getDocs(
          query(
            collection(db, `${basePath}/canons/${c.id}/rules`),
            where('workspaceId', '==', workspaceId),
            where('canonId', '==', c.id),
            limit(100)
          )
        );
        rulesByCanon[c.id] = rSnap.docs.map((d) => d.data() as Rule);
      })
    );

    const findingsByEval: Record<string, Finding[]> = {};
    await Promise.all(
      evaluations.slice(0, 15).map(async (ev) => {
        const fSnap = await getDocs(
          query(
            collection(db, `${basePath}/evaluations/${ev.id}/findings`),
            where('workspaceId', '==', workspaceId),
            where('evaluationId', '==', ev.id),
            limit(100)
          )
        );
        findingsByEval[ev.id] = fSnap.docs.map((d) => d.data() as Finding);
      })
    );

    return {
      projects,
      canons,
      rulesByCanon,
      projectCanons,
      evaluations,
      findingsByEval,
      integrations,
      auditEvents,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, basePath);
  }
}

export async function createProject(
  workspaceId: string,
  user: User,
  input: {
    name: string;
    description: string;
    repositoryUrl?: string;
    defaultBranch?: string;
    language?: string;
    inheritWorkspaceCanons?: boolean;
  }
): Promise<Project> {
  const id = makeId('proj');
  const path = `workspaces/${workspaceId}/projects/${id}`;
  try {
    const payload = {
      id,
      workspaceId,
      ownerId: user.uid,
      name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX),
      description: clampStr(input.description, BLUEPRINT_LIMITS.DESC_MAX),
      ...(input.repositoryUrl?.trim() ? { repositoryUrl: clampStr(input.repositoryUrl, BLUEPRINT_LIMITS.REPO_URL_MAX) } : {}),
      defaultBranch: clampStr(input.defaultBranch || 'main', 64),
      language: clampStr(input.language || 'TypeScript', 48),
      inheritWorkspaceCanons: Boolean(input.inheritWorkspaceCanons),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'workspaces', workspaceId, 'projects', id), payload);
    await logAuditEvent(workspaceId, user, 'project.created', 'Project', id, `Created project "${payload.name}"`);
    const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'projects', id));
    return snap.data() as Project;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProject(
  workspaceId: string,
  user: User,
  projectId: string,
  updates: Partial<Pick<Project, 'name' | 'description' | 'repositoryUrl' | 'defaultBranch' | 'language' | 'inheritWorkspaceCanons'>>
): Promise<void> {
  const path = `workspaces/${workspaceId}/projects/${projectId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) clean.name = clampStr(updates.name, BLUEPRINT_LIMITS.NAME_MAX);
    if (updates.description !== undefined) clean.description = clampStr(updates.description, BLUEPRINT_LIMITS.DESC_MAX);
    if (updates.repositoryUrl !== undefined) clean.repositoryUrl = clampStr(updates.repositoryUrl, BLUEPRINT_LIMITS.REPO_URL_MAX);
    if (updates.defaultBranch !== undefined) clean.defaultBranch = clampStr(updates.defaultBranch, 64);
    if (updates.language !== undefined) clean.language = clampStr(updates.language, 48);
    if (updates.inheritWorkspaceCanons !== undefined) clean.inheritWorkspaceCanons = Boolean(updates.inheritWorkspaceCanons);

    await updateDoc(doc(db, 'workspaces', workspaceId, 'projects', projectId), clean);
    await logAuditEvent(workspaceId, user, 'project.updated', 'Project', projectId, `Updated project configuration`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCanon(
  workspaceId: string,
  user: User,
  input: {
    name: string;
    description: string;
    domain?: string;
    version?: string;
    status?: LifecycleStatus;
    isTemplate?: boolean;
  }
): Promise<Canon> {
  const id = makeId('canon');
  const path = `workspaces/${workspaceId}/canons/${id}`;
  try {
    const payload = {
      id,
      workspaceId,
      ownerId: user.uid,
      name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX),
      description: clampStr(input.description, BLUEPRINT_LIMITS.DESC_MAX),
      domain: clampStr(input.domain || 'Engineering', 64),
      version: clampStr(input.version || '1.0.0', BLUEPRINT_LIMITS.VERSION_MAX),
      status: input.status || 'Draft',
      isTemplate: Boolean(input.isTemplate),
      ruleCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'workspaces', workspaceId, 'canons', id), payload);
    await logAuditEvent(workspaceId, user, 'canon.created', 'Canon', id, `Created Canon "${payload.name}" v${payload.version}`);
    const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'canons', id));
    return snap.data() as Canon;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCanon(
  workspaceId: string,
  user: User,
  canonId: string,
  updates: Partial<Pick<Canon, 'name' | 'description' | 'domain' | 'version' | 'status' | 'isTemplate' | 'ruleCount'>>
): Promise<void> {
  const path = `workspaces/${workspaceId}/canons/${canonId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) clean.name = clampStr(updates.name, BLUEPRINT_LIMITS.NAME_MAX);
    if (updates.description !== undefined) clean.description = clampStr(updates.description, BLUEPRINT_LIMITS.DESC_MAX);
    if (updates.domain !== undefined) clean.domain = clampStr(updates.domain, 64);
    if (updates.version !== undefined) clean.version = clampStr(updates.version, BLUEPRINT_LIMITS.VERSION_MAX);
    if (updates.status !== undefined) clean.status = updates.status;
    if (updates.isTemplate !== undefined) clean.isTemplate = Boolean(updates.isTemplate);
    if (updates.ruleCount !== undefined) clean.ruleCount = updates.ruleCount;

    await updateDoc(doc(db, 'workspaces', workspaceId, 'canons', canonId), clean);
    await logAuditEvent(workspaceId, user, 'canon.updated', 'Canon', canonId, `Updated Canon metadata`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function duplicateCanon(
  workspaceId: string,
  user: User,
  sourceCanon: Canon,
  sourceRules: Rule[],
  customName?: string
): Promise<Canon> {
  const newCanon = await createCanon(workspaceId, user, {
    name: customName || `${sourceCanon.name} (Copy)`,
    description: sourceCanon.description,
    domain: sourceCanon.domain,
    version: '1.0.0',
    status: 'Draft',
    isTemplate: false,
  });

  for (const r of sourceRules) {
    await createRule(workspaceId, user, newCanon.id, {
      code: r.code,
      name: r.name,
      description: r.description,
      rationale: r.rationale,
      category: r.category,
      severity: r.severity,
      evaluationMethod: r.evaluationMethod,
      scope: r.scope,
      status: r.status,
      version: '1.0.0',
      criteria: r.criteria,
      compliantExample: r.compliantExample,
      nonCompliantExample: r.nonCompliantExample,
      machineConfig: r.machineConfig,
    });
  }

  return newCanon;
}

export async function createRule(
  workspaceId: string,
  user: User,
  canonId: string,
  input: Omit<Rule, 'id' | 'workspaceId' | 'canonId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  changeSummary = 'Initial rule definition created.'
): Promise<Rule> {
  const id = makeId('rule');
  const path = `workspaces/${workspaceId}/canons/${canonId}/rules/${id}`;
  try {
    const cleanCriteria = (input.criteria || [])
      .map((c) => clampStr(c, BLUEPRINT_LIMITS.CRITERIA_ITEM_MAX))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.CRITERIA_MAX_ITEMS);
    const cleanCfg = sanitizeMachineConfig(input.machineConfig);

    const payload = {
      id,
      workspaceId,
      canonId,
      ownerId: user.uid,
      code: clampStr(input.code || 'STD-001', BLUEPRINT_LIMITS.CODE_MAX),
      name: clampStr(input.name, BLUEPRINT_LIMITS.RULE_NAME_MAX),
      description: clampStr(input.description, BLUEPRINT_LIMITS.RULE_DESC_MAX),
      rationale: clampStr(input.rationale || 'Required engineering governance invariant.', BLUEPRINT_LIMITS.RATIONALE_MAX),
      category: clampStr(input.category || 'Architecture', BLUEPRINT_LIMITS.CATEGORY_MAX),
      severity: input.severity,
      evaluationMethod: input.evaluationMethod,
      scope: input.scope,
      status: input.status,
      version: clampStr(input.version || '1.0.0', BLUEPRINT_LIMITS.VERSION_MAX),
      criteria: cleanCriteria,
      ...(input.compliantExample?.trim()
        ? { compliantExample: clampStr(input.compliantExample, BLUEPRINT_LIMITS.EXAMPLE_MAX) }
        : {}),
      ...(input.nonCompliantExample?.trim()
        ? { nonCompliantExample: clampStr(input.nonCompliantExample, BLUEPRINT_LIMITS.EXAMPLE_MAX) }
        : {}),
      ...(cleanCfg ? { machineConfig: cleanCfg } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'workspaces', workspaceId, 'canons', canonId, 'rules', id), payload);

    const verId = makeId('ver');
    await setDoc(doc(db, 'workspaces', workspaceId, 'canons', canonId, 'rules', id, 'versions', verId), {
      id: verId,
      workspaceId,
      canonId,
      ruleId: id,
      ownerId: user.uid,
      version: payload.version,
      changeSummary: clampStr(changeSummary, BLUEPRINT_LIMITS.CHANGE_SUMMARY_MAX),
      severity: payload.severity,
      status: payload.status,
      snapshotName: payload.name,
      snapshotDescription: payload.description,
      authorName: clampStr(user.displayName || user.email || 'Engineer', 120),
      createdAt: serverTimestamp(),
    });

    await logAuditEvent(
      workspaceId,
      user,
      'rule.created',
      'Rule',
      id,
      `Created rule ${payload.code} (${payload.name}) v${payload.version}`
    );

    const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'canons', canonId, 'rules', id));
    return snap.data() as Rule;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRuleWithVersion(
  workspaceId: string,
  user: User,
  canonId: string,
  ruleId: string,
  updates: Omit<Rule, 'id' | 'workspaceId' | 'canonId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  changeSummary: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/canons/${canonId}/rules/${ruleId}`;
  try {
    const cleanCriteria = (updates.criteria || [])
      .map((c) => clampStr(c, BLUEPRINT_LIMITS.CRITERIA_ITEM_MAX))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.CRITERIA_MAX_ITEMS);
    const cleanCfg = sanitizeMachineConfig(updates.machineConfig);

    const payload: Record<string, unknown> = {
      code: clampStr(updates.code, BLUEPRINT_LIMITS.CODE_MAX),
      name: clampStr(updates.name, BLUEPRINT_LIMITS.RULE_NAME_MAX),
      description: clampStr(updates.description, BLUEPRINT_LIMITS.RULE_DESC_MAX),
      rationale: clampStr(updates.rationale, BLUEPRINT_LIMITS.RATIONALE_MAX),
      category: clampStr(updates.category, BLUEPRINT_LIMITS.CATEGORY_MAX),
      severity: updates.severity,
      evaluationMethod: updates.evaluationMethod,
      scope: updates.scope,
      status: updates.status,
      version: clampStr(updates.version, BLUEPRINT_LIMITS.VERSION_MAX),
      criteria: cleanCriteria,
      compliantExample: clampStr(updates.compliantExample, BLUEPRINT_LIMITS.EXAMPLE_MAX),
      nonCompliantExample: clampStr(updates.nonCompliantExample, BLUEPRINT_LIMITS.EXAMPLE_MAX),
      updatedAt: serverTimestamp(),
    };
    if (cleanCfg) {
      payload.machineConfig = cleanCfg;
    }

    await updateDoc(doc(db, 'workspaces', workspaceId, 'canons', canonId, 'rules', ruleId), payload);

    const verId = makeId('ver');
    await setDoc(doc(db, 'workspaces', workspaceId, 'canons', canonId, 'rules', ruleId, 'versions', verId), {
      id: verId,
      workspaceId,
      canonId,
      ruleId,
      ownerId: user.uid,
      version: payload.version,
      changeSummary: clampStr(changeSummary || 'Updated rule specification.', BLUEPRINT_LIMITS.CHANGE_SUMMARY_MAX),
      severity: updates.severity,
      status: updates.status,
      snapshotName: payload.name,
      snapshotDescription: payload.description,
      authorName: clampStr(user.displayName || user.email || 'Engineer', 120),
      createdAt: serverTimestamp(),
    });

    await logAuditEvent(
      workspaceId,
      user,
      'rule.updated',
      'Rule',
      ruleId,
      `Updated rule ${payload.code} to v${payload.version}: ${changeSummary || 'Specification modified'}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRule(
  workspaceId: string,
  user: User,
  canonId: string,
  ruleId: string,
  ruleCode: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/canons/${canonId}/rules/${ruleId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'canons', canonId, 'rules', ruleId));
    await logAuditEvent(workspaceId, user, 'rule.deleted', 'Rule', ruleId, `Deleted rule ${ruleCode}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadRuleVersions(
  workspaceId: string,
  canonId: string,
  ruleId: string
): Promise<RuleVersion[]> {
  const path = `workspaces/${workspaceId}/canons/${canonId}/rules/${ruleId}/versions`;
  try {
    const q = query(
      collection(db, path),
      where('workspaceId', '==', workspaceId),
      where('ruleId', '==', ruleId),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as RuleVersion);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function assignCanonToProject(
  workspaceId: string,
  user: User,
  projectId: string,
  canon: Canon,
  enforcementMode: EnforcementMode = 'Blocking'
): Promise<ProjectCanon> {
  const id = makeId('pc');
  const path = `workspaces/${workspaceId}/projectCanons/${id}`;
  try {
    const payload = {
      id,
      workspaceId,
      ownerId: user.uid,
      projectId,
      canonId: canon.id,
      pinnedVersion: canon.version,
      enforcementMode,
      enabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'workspaces', workspaceId, 'projectCanons', id), payload);
    await logAuditEvent(
      workspaceId,
      user,
      'canon.assigned',
      'ProjectCanon',
      id,
      `Assigned ${canon.name} v${canon.version} (${enforcementMode}) to project`
    );
    const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'projectCanons', id));
    return snap.data() as ProjectCanon;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectCanon(
  workspaceId: string,
  user: User,
  assignmentId: string,
  updates: Partial<Pick<ProjectCanon, 'pinnedVersion' | 'enforcementMode' | 'enabled'>>
): Promise<void> {
  const path = `workspaces/${workspaceId}/projectCanons/${assignmentId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'projectCanons', assignmentId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(
      workspaceId,
      user,
      'project_canon.updated',
      'ProjectCanon',
      assignmentId,
      `Updated Canon assignment policy`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeProjectCanon(
  workspaceId: string,
  user: User,
  assignmentId: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/projectCanons/${assignmentId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'projectCanons', assignmentId));
    await logAuditEvent(
      workspaceId,
      user,
      'canon.unassigned',
      'ProjectCanon',
      assignmentId,
      `Removed Canon assignment from project`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveEvaluationRun(
  workspaceId: string,
  user: User,
  params: {
    project: Project;
    target: string;
    targetType: TargetType;
    canonVersions: string[];
    durationMs: number;
    findings: Array<Omit<Finding, 'id' | 'workspaceId' | 'ownerId' | 'evaluationId' | 'createdAt' | 'updatedAt'>>;
  }
): Promise<{ evaluation: Evaluation; findings: Finding[] }> {
  const evalId = makeId('eval');
  const path = `workspaces/${workspaceId}/evaluations/${evalId}`;
  try {
    const summary: EvaluationSummary = {
      passed: params.findings.filter((f) => f.result === 'Pass').length,
      failed: params.findings.filter((f) => f.result === 'Fail').length,
      warnings: params.findings.filter((f) => f.result === 'Warning').length,
      notApplicable: params.findings.filter((f) => f.result === 'Not Applicable').length,
      unableToEvaluate: params.findings.filter((f) => f.result === 'Unable to Evaluate').length,
      totalRules: params.findings.length,
    };

    let overallResult: OverallResult = 'Pass';
    if (summary.failed > 0) overallResult = 'Fail';
    else if (summary.unableToEvaluate > 0 && summary.passed === 0) overallResult = 'Incomplete';
    else if (summary.warnings > 0 || summary.unableToEvaluate > 0) overallResult = 'Warning';

    await setDoc(doc(db, 'workspaces', workspaceId, 'evaluations', evalId), {
      id: evalId,
      workspaceId,
      ownerId: user.uid,
      projectId: params.project.id,
      projectName: clampStr(params.project.name, BLUEPRINT_LIMITS.NAME_MAX),
      target: clampStr(params.target, BLUEPRINT_LIMITS.TARGET_MAX),
      targetType: params.targetType,
      overallResult,
      status: 'Completed',
      canonVersions: params.canonVersions.slice(0, 25),
      summary,
      durationMs: Math.max(0, Math.min(600000, Math.round(params.durationMs))),
      startedAt: serverTimestamp(),
      completedAt: serverTimestamp(),
    });

    const batch = writeBatch(db);
    const findingIds: string[] = [];
    for (const f of params.findings) {
      const fId = makeId('find');
      findingIds.push(fId);
      batch.set(doc(db, 'workspaces', workspaceId, 'evaluations', evalId, 'findings', fId), {
        id: fId,
        workspaceId,
        ownerId: user.uid,
        evaluationId: evalId,
        projectId: params.project.id,
        ruleId: f.ruleId,
        ruleCode: clampStr(f.ruleCode, BLUEPRINT_LIMITS.CODE_MAX),
        ruleName: clampStr(f.ruleName, BLUEPRINT_LIMITS.RULE_NAME_MAX),
        ruleVersion: clampStr(f.ruleVersion, BLUEPRINT_LIMITS.VERSION_MAX),
        result: f.result,
        severity: f.severity,
        evaluationMethod: f.evaluationMethod,
        ...(typeof f.confidence === 'number' ? { confidence: Math.max(0, Math.min(1, f.confidence)) } : {}),
        explanation: clampStr(f.explanation, BLUEPRINT_LIMITS.EXPLANATION_MAX),
        evidence: clampStr(f.evidence, BLUEPRINT_LIMITS.EVIDENCE_MAX),
        location: clampStr(f.location, BLUEPRINT_LIMITS.LOCATION_MAX),
        remediation: clampStr(f.remediation, BLUEPRINT_LIMITS.REMEDIATION_MAX),
        resolutionStatus: f.resolutionStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    await logAuditEvent(
      workspaceId,
      user,
      'evaluation.completed',
      'Evaluation',
      evalId,
      `Evaluated "${params.target}" on ${params.project.name}: ${overallResult} (${summary.failed} failed, ${summary.warnings} warnings)`
    );

    const evalSnap = await getDoc(doc(db, 'workspaces', workspaceId, 'evaluations', evalId));
    const findingsSnap = await getDocs(
      query(
        collection(db, 'workspaces', workspaceId, 'evaluations', evalId, 'findings'),
        where('workspaceId', '==', workspaceId),
        where('evaluationId', '==', evalId),
        limit(100)
      )
    );

    return {
      evaluation: evalSnap.data() as Evaluation,
      findings: findingsSnap.docs.map((d) => d.data() as Finding),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFindingResolution(
  workspaceId: string,
  user: User,
  evaluationId: string,
  findingId: string,
  ruleCode: string,
  resolutionStatus: ResolutionStatus
): Promise<void> {
  const path = `workspaces/${workspaceId}/evaluations/${evaluationId}/findings/${findingId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'evaluations', evaluationId, 'findings', findingId), {
      resolutionStatus,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(
      workspaceId,
      user,
      'finding.resolved',
      'Finding',
      findingId,
      `Marked finding for ${ruleCode} as "${resolutionStatus}"`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertIntegration(
  workspaceId: string,
  user: User,
  input: {
    id?: string;
    provider: IntegrationProvider;
    name: string;
    status: IntegrationStatus;
    endpointOrTarget: string;
    enforcementPolicy: IntegrationPolicy;
  }
): Promise<Integration> {
  const id = input.id || makeId('int');
  const path = `workspaces/${workspaceId}/integrations/${id}`;
  try {
    if (input.id) {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'integrations', id), {
        name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX),
        status: input.status,
        endpointOrTarget: clampStr(input.endpointOrTarget, 300),
        enforcementPolicy: input.enforcementPolicy,
        updatedAt: serverTimestamp(),
      });
      await logAuditEvent(workspaceId, user, 'integration.updated', 'Integration', id, `Updated ${input.provider} integration "${input.name}"`);
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'integrations', id), {
        id,
        workspaceId,
        ownerId: user.uid,
        provider: input.provider,
        name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX),
        status: input.status,
        endpointOrTarget: clampStr(input.endpointOrTarget, 300),
        enforcementPolicy: input.enforcementPolicy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAuditEvent(workspaceId, user, 'integration.created', 'Integration', id, `Configured ${input.provider} integration "${input.name}"`);
    }
    const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'integrations', id));
    return snap.data() as Integration;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
