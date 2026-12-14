/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Layers, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuditLogView } from './components/AuditLogView';
import { AuthGate } from './components/AuthGate';
import { CanonEditorView } from './components/CanonEditorView';
import { CanonLibraryView } from './components/CanonLibraryView';
import { CanonSeal } from './components/CanonSeal';
import { DashboardView } from './components/DashboardView';
import { EvaluationsView } from './components/EvaluationsView';
import { IntegrationsView } from './components/IntegrationsView';
import { ProjectsView } from './components/ProjectsView';
import { RuleDetailView } from './components/RuleDetailView';
import { Sidebar } from './components/Sidebar';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  assignCanonToProject,
  createCanon,
  createProject,
  createRule,
  createWorkspace,
  deleteRule,
  duplicateCanon,
  ensureUserProfile,
  initializeSampleWorkspace,
  listWorkspaces,
  loadWorkspaceBundle,
  removeProjectCanon,
  saveEvaluationRun,
  updateActiveWorkspace,
  updateCanon,
  updateFindingResolution,
  updateProjectCanon,
  updateRuleWithVersion,
  upsertIntegration,
  type WorkspaceBundle,
} from './services/canonStore';
import type {
  AppRoute,
  Canon,
  EnforcementMode,
  EvaluationMethod,
  Finding,
  LifecycleStatus,
  Project,
  ProjectCanon,
  ResolutionStatus,
  Rule,
  RuleScope,
  Severity,
  TargetType,
  Workspace,
} from './types/canon';

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Dashboard',
  projects: 'Projects',
  library: 'Canon Library',
  editor: 'Canon Editor',
  'rule-detail': 'Rule Specification',
  evaluations: 'Evaluations',
  integrations: 'Integrations',
  audit: 'Audit Log',
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(false);
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);

  const [bundle, setBundle] = useState<WorkspaceBundle>({
    projects: [],
    canons: [],
    rulesByCanon: {},
    projectCanons: [],
    evaluations: [],
    findingsByEval: {},
    integrations: [],
    auditEvents: [],
  });

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedCanonId, setSelectedCanonId] = useState<string | null>(null);
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [selectedEvalId, setSelectedEvalId] = useState<string | null>(null);
  const [runnerDefaultProjectId, setRunnerDefaultProjectId] = useState<string | null>(null);

  const [showNewWorkspace, setShowNewWorkspace] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsDesc, setNewWsDesc] = useState('');

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setWorkspaces([]);
        setActiveWorkspaceId(null);
        return;
      }
      setLoadingWorkspaces(true);
      try {
        const profile = await ensureUserProfile(nextUser);
        const list = await listWorkspaces(nextUser.uid);
        setWorkspaces(list);
        if (list.length > 0) {
          const preferred =
            list.find((w) => w.id === profile.activeWorkspaceId)?.id ?? list[0].id;
          setActiveWorkspaceId(preferred);
        }
      } finally {
        setLoadingWorkspaces(false);
      }
    });
    return unsub;
  }, []);

  const refreshBundle = useCallback(async (wsId: string) => {
    setLoadingBundle(true);
    try {
      const data = await loadWorkspaceBundle(wsId);
      setBundle(data);
      setSelectedProjectId((prev) =>
        prev && data.projects.some((p) => p.id === prev) ? prev : data.projects[0]?.id ?? null
      );
      setSelectedCanonId((prev) =>
        prev && data.canons.some((c) => c.id === prev) ? prev : data.canons[0]?.id ?? null
      );
      setSelectedEvalId((prev) =>
        prev && data.evaluations.some((e) => e.id === prev)
          ? prev
          : data.evaluations[0]?.id ?? null
      );
    } finally {
      setLoadingBundle(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user && activeWorkspaceId) {
      refreshBundle(activeWorkspaceId);
    }
  }, [authReady, user, activeWorkspaceId, refreshBundle]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleInitializeSample = async () => {
    if (!user) return;
    setSeedingSample(true);
    try {
      const ws = await initializeSampleWorkspace(user);
      setWorkspaces((prev) => [ws, ...prev]);
      setActiveWorkspaceId(ws.id);
      setRoute('dashboard');
    } finally {
      setSeedingSample(false);
    }
  };

  const handleCreateWorkspaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newWsName.trim()) return;
    const ws = await createWorkspace(user, newWsName.trim(), newWsDesc.trim());
    setWorkspaces((prev) => [ws, ...prev]);
    setActiveWorkspaceId(ws.id);
    setNewWsName('');
    setNewWsDesc('');
    setShowNewWorkspace(false);
    setRoute('dashboard');
  };

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const allRules = Object.values(bundle.rulesByCanon).flat();
  const allFindings = Object.values(bundle.findingsByEval).flat();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0A0C10] flex items-center justify-center text-xs text-[#7D8590]">
        Loading Canon...
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignIn={handleSignIn} signingIn={signingIn} error={authError} />;
  }

  // First-time onboarding when user has no workspaces yet
  if (!loadingWorkspaces && workspaces.length === 0) {
    return (
      <div className="min-h-screen bg-[#0A0C10] text-[#E6EDF3] flex flex-col items-center justify-center p-6">
        <div className="max-w-xl w-full border border-[#232834] bg-[#11141B] rounded-lg p-7 space-y-6">
          <div className="flex items-center gap-3">
            <CanonSeal size={26} className="text-[#E6EDF3]" />
            <div>
              <h1 className="font-display text-lg font-semibold text-[#E6EDF3]">
                Create Your First Canon Workspace
              </h1>
              <p className="text-xs text-[#8B949E]">
                Signed in as {user.displayName || user.email}
              </p>
            </div>
          </div>

          <p className="text-xs text-[#9BA3B0] leading-relaxed">
            Workspaces isolate your projects, engineering standards, evaluation runs, and audit
            history. Start with a pre-configured engineering workspace or create an empty one.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={handleInitializeSample}
              disabled={seedingSample}
              className="p-4 text-left border border-[#D49B35]/50 bg-[#161922] hover:border-[#D49B35] rounded-md space-y-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E6EDF3]">
                <Sparkles className="w-4 h-4 text-[#D49B35]" />
                <span>{seedingSample ? 'Initializing...' : 'Load Sample Workspace'}</span>
              </div>
              <p className="text-[11px] text-[#8B949E] leading-relaxed">
                Includes 3 projects, 3 Canons, 8 structured rules, sample evaluations, and MCP/GitHub integrations.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setShowNewWorkspace(true)}
              disabled={seedingSample}
              className="p-4 text-left border border-[#232834] bg-[#0D1016] hover:border-[#363F52] rounded-md space-y-2 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E6EDF3]">
                <Layers className="w-4 h-4 text-[#9BA3B0]" />
                <span>Create Blank Workspace</span>
              </div>
              <p className="text-[11px] text-[#8B949E] leading-relaxed">
                Start clean and define your own projects, Canons, and custom rules from scratch.
              </p>
            </button>
          </div>

          <div className="pt-2 border-t border-[#1E232E] flex justify-end">
            <button
              type="button"
              onClick={handleSignOut}
              className="text-xs text-[#7D8590] hover:text-[#E6EDF3] cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>

        {showNewWorkspace && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <form
              onSubmit={handleCreateWorkspaceSubmit}
              className="w-full max-w-md border border-[#282E3B] bg-[#11141B] rounded-lg overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#E6EDF3]">New Workspace</h2>
                <button
                  type="button"
                  onClick={() => setShowNewWorkspace(false)}
                  className="text-[#7D8590] hover:text-[#E6EDF3] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Workspace Name</label>
                  <input
                    required
                    value={newWsName}
                    onChange={(e) => setNewWsName(e.target.value)}
                    placeholder="e.g., Acme Platform Engineering"
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  />
                </div>
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Description</label>
                  <textarea
                    rows={2}
                    value={newWsDesc}
                    onChange={(e) => setNewWsDesc(e.target.value)}
                    placeholder="Scope of engineering standards governed here..."
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  />
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-[#1E232E] flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowNewWorkspace(false)}
                  className="px-3.5 py-1.5 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white cursor-pointer"
                >
                  Create Workspace
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  const ruleDetailCanon =
    bundle.canons.find((c) => c.id === selectedCanonId) ?? bundle.canons[0] ?? null;
  const ruleDetailRule = ruleDetailCanon
    ? (bundle.rulesByCanon[ruleDetailCanon.id] ?? []).find((r) => r.id === selectedRuleId) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#0A0C10] text-[#E6EDF3] flex">
      <Sidebar
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={async (wsId) => {
          setActiveWorkspaceId(wsId);
          await updateActiveWorkspace(user.uid, wsId);
        }}
        onOpenNewWorkspace={() => setShowNewWorkspace(true)}
        route={route}
        onNavigate={setRoute}
        userDisplayName={user.displayName || 'Engineer'}
        userEmail={user.email || ''}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="h-14 px-6 lg:px-8 border-b border-[#1E232E] bg-[#0A0C10] flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-2 text-xs whitespace-nowrap min-w-0">
            <span className="text-[#7D8590] truncate max-w-[180px]">
              {activeWorkspace?.name ?? 'Workspace'}
            </span>
            <span aria-hidden="true" className="text-[#3C4454]">/</span>
            <h1 className="font-display text-sm font-semibold text-[#E6EDF3]">
              {ROUTE_TITLES[route]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => activeWorkspaceId && refreshBundle(activeWorkspaceId)}
              title="Refresh workspace data"
              className="p-1.5 text-[#7D8590] hover:text-[#E6EDF3] rounded-md transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingBundle ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setRoute('evaluations')}
              className="px-3.5 py-1.5 text-xs font-medium bg-[#171B24] border border-[#282E3B] hover:border-[#D49B35] text-[#E6EDF3] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Verify Code
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-6 lg:px-8 py-7 max-w-[1360px] w-full mx-auto">
          {loadingBundle && bundle.canons.length === 0 && bundle.projects.length === 0 ? (
            <div className="space-y-4">
              <div className="h-24 bg-[#11141B] border border-[#1E232E] rounded-lg animate-pulse" />
              <div className="h-64 bg-[#11141B] border border-[#1E232E] rounded-lg animate-pulse" />
            </div>
          ) : (
            <>
              {route === 'dashboard' && (
                <DashboardView
                  projects={bundle.projects}
                  canons={bundle.canons}
                  rules={allRules}
                  evaluations={bundle.evaluations}
                  findings={allFindings}
                  auditEvents={bundle.auditEvents}
                  onNavigate={setRoute}
                  onSelectEvaluation={(evalId) => {
                    setSelectedEvalId(evalId);
                    setRoute('evaluations');
                  }}
                  onSelectRule={(canonId, ruleId) => {
                    setSelectedCanonId(canonId);
                    setSelectedRuleId(ruleId);
                    setRoute('rule-detail');
                  }}
                  onSelectProject={(projectId) => {
                    setSelectedProjectId(projectId);
                    setRoute('projects');
                  }}
                />
              )}

              {route === 'projects' && activeWorkspace && (
                <ProjectsView
                  projects={bundle.projects}
                  selectedProjectId={selectedProjectId}
                  onSelectProject={setSelectedProjectId}
                  canons={bundle.canons}
                  rulesByCanon={bundle.rulesByCanon}
                  projectCanons={bundle.projectCanons}
                  evaluations={bundle.evaluations}
                  findings={allFindings}
                  onCreateProject={async (input) => {
                    const created = await createProject(activeWorkspace.id, user, input);
                    await refreshBundle(activeWorkspace.id);
                    return created;
                  }}
                  onAssignCanon={async (projectId, canon, mode: EnforcementMode) => {
                    await assignCanonToProject(activeWorkspace.id, user, projectId, canon, mode);
                    await refreshBundle(activeWorkspace.id);
                  }}
                  onUpdateAssignment={async (
                    assignmentId: string,
                    updates: Partial<
                      Pick<ProjectCanon, 'enabled' | 'enforcementMode' | 'pinnedVersion'>
                    >
                  ) => {
                    await updateProjectCanon(activeWorkspace.id, user, assignmentId, updates);
                    await refreshBundle(activeWorkspace.id);
                  }}
                  onRemoveAssignment={async (assignmentId: string) => {
                    await removeProjectCanon(activeWorkspace.id, user, assignmentId);
                    await refreshBundle(activeWorkspace.id);
                  }}
                  onOpenRule={(canonId, ruleId) => {
                    setSelectedCanonId(canonId);
                    setSelectedRuleId(ruleId);
                    setRoute('rule-detail');
                  }}
                  onRunEvaluationForProject={(projectId) => {
                    setRunnerDefaultProjectId(projectId);
                    setRoute('evaluations');
                  }}
                  onSelectEvaluation={(evalId) => {
                    setSelectedEvalId(evalId);
                    setRoute('evaluations');
                  }}
                />
              )}

              {route === 'library' && activeWorkspace && (
                <CanonLibraryView
                  canons={bundle.canons}
                  rulesByCanon={bundle.rulesByCanon}
                  projects={bundle.projects}
                  onCreateCanon={async (input) => {
                    const created = await createCanon(activeWorkspace.id, user, input);
                    await refreshBundle(activeWorkspace.id);
                    return created;
                  }}
                  onDuplicateCanon={async (canon, customName) => {
                    const sourceRules = bundle.rulesByCanon[canon.id] ?? [];
                    const copy = await duplicateCanon(
                      activeWorkspace.id,
                      user,
                      canon,
                      sourceRules,
                      customName
                    );
                    await refreshBundle(activeWorkspace.id);
                    setSelectedCanonId(copy.id);
                    setRoute('editor');
                  }}
                  onImportCanon={async (payload) => {
                    const created = await createCanon(activeWorkspace.id, user, {
                      name: payload.name,
                      description: payload.description || 'Imported Canon standard',
                      domain: payload.domain || 'Engineering',
                      version: payload.version || '1.0.0',
                      status: 'Draft',
                      isTemplate: false,
                    });
                    for (const rawRule of payload.rules) {
                      if (!rawRule.name || !rawRule.description) continue;
                      await createRule(activeWorkspace.id, user, created.id, {
                        code: rawRule.code || 'IMP-001',
                        name: rawRule.name,
                        description: rawRule.description,
                        rationale: rawRule.rationale || 'Imported standard rule.',
                        category: rawRule.category || 'Architecture',
                        severity: (rawRule.severity as Severity) || 'Medium',
                        evaluationMethod:
                          (rawRule.evaluationMethod as EvaluationMethod) || 'AI-Assisted',
                        scope: (rawRule.scope as RuleScope) || 'File',
                        status: (rawRule.status as LifecycleStatus) || 'Draft',
                        version: rawRule.version || '1.0.0',
                        criteria: Array.isArray(rawRule.criteria) ? rawRule.criteria : [],
                        compliantExample: rawRule.compliantExample || '',
                        nonCompliantExample: rawRule.nonCompliantExample || '',
                        machineConfig: rawRule.machineConfig,
                      });
                    }
                    await refreshBundle(activeWorkspace.id);
                    setSelectedCanonId(created.id);
                    setRoute('editor');
                  }}
                  onAssignCanonToProject={async (projectId, canon) => {
                    await assignCanonToProject(activeWorkspace.id, user, projectId, canon, 'Blocking');
                    await refreshBundle(activeWorkspace.id);
                  }}
                  onOpenEditor={(canonId) => {
                    setSelectedCanonId(canonId);
                    setRoute('editor');
                  }}
                />
              )}

              {route === 'editor' && activeWorkspace && (
                <CanonEditorView
                  canons={bundle.canons}
                  selectedCanonId={selectedCanonId}
                  onSelectCanon={setSelectedCanonId}
                  rulesByCanon={bundle.rulesByCanon}
                  onUpdateCanon={async (canonId, updates) => {
                    await updateCanon(activeWorkspace.id, user, canonId, updates);
                    await refreshBundle(activeWorkspace.id);
                  }}
                  onCreateRule={async (canonId, input) => {
                    const created = await createRule(activeWorkspace.id, user, canonId, input);
                    await refreshBundle(activeWorkspace.id);
                    return created;
                  }}
                  onUpdateRule={async (canonId, ruleId, updates, summary) => {
                    await updateRuleWithVersion(
                      activeWorkspace.id,
                      user,
                      canonId,
                      ruleId,
                      updates,
                      summary
                    );
                    await refreshBundle(activeWorkspace.id);
                  }}
                  onDeleteRule={async (canonId, ruleId, ruleCode) => {
                    await deleteRule(activeWorkspace.id, user, canonId, ruleId, ruleCode);
                    await refreshBundle(activeWorkspace.id);
                  }}
                  onOpenRuleDetail={(canonId, ruleId) => {
                    setSelectedCanonId(canonId);
                    setSelectedRuleId(ruleId);
                    setRoute('rule-detail');
                  }}
                />
              )}

              {route === 'rule-detail' &&
                activeWorkspace &&
                ruleDetailCanon &&
                ruleDetailRule && (
                  <RuleDetailView
                    workspaceId={activeWorkspace.id}
                    canon={ruleDetailCanon}
                    rule={ruleDetailRule}
                    projects={bundle.projects}
                    projectCanons={bundle.projectCanons}
                    findings={allFindings}
                    onBackToEditor={() => setRoute('editor')}
                    onSelectEvaluation={(evalId) => {
                      setSelectedEvalId(evalId);
                      setRoute('evaluations');
                    }}
                  />
                )}

              {route === 'evaluations' && activeWorkspace && (
                <EvaluationsView
                  projects={bundle.projects}
                  canons={bundle.canons}
                  rulesByCanon={bundle.rulesByCanon}
                  projectCanons={bundle.projectCanons}
                  evaluations={bundle.evaluations}
                  findingsByEval={bundle.findingsByEval}
                  selectedEvalId={selectedEvalId}
                  onSelectEval={setSelectedEvalId}
                  defaultRunnerProjectId={runnerDefaultProjectId}
                  onRunEvaluation={async ({
                    project,
                    target,
                    targetType,
                    codeContent,
                  }: {
                    project: Project;
                    target: string;
                    targetType: TargetType;
                    codeContent: string;
                  }) => {
                    const started = performance.now();
                    const activeAssignments = bundle.projectCanons.filter(
                      (pc) => pc.projectId === project.id && pc.enabled
                    );
                    const canonVersions = activeAssignments.map((pc) => {
                      const c = bundle.canons.find((item) => item.id === pc.canonId);
                      return `${c?.name || pc.canonId}@${pc.pinnedVersion}`;
                    });
                    const activeRulesForProject: Rule[] = activeAssignments.flatMap((pc) =>
                      (bundle.rulesByCanon[pc.canonId] ?? []).filter((r) => r.status === 'Active')
                    );

                    const resp = await fetch('/api/evaluate', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        projectName: project.name,
                        target,
                        codeContent,
                        rules: activeRulesForProject,
                      }),
                    });

                    if (!resp.ok) {
                      const errBody = await resp.json().catch(() => ({}));
                      throw new Error(errBody.error || 'Evaluation request failed.');
                    }

                    const data = (await resp.json()) as {
                      findings: Array<
                        Omit<
                          Finding,
                          | 'id'
                          | 'workspaceId'
                          | 'ownerId'
                          | 'evaluationId'
                          | 'createdAt'
                          | 'updatedAt'
                        >
                      >;
                      aiError: string | null;
                    };

                    const preparedFindings = data.findings.map((f) => ({
                      ...f,
                      projectId: project.id,
                      resolutionStatus: (f.result === 'Pass' || f.result === 'Not Applicable'
                        ? 'Resolved'
                        : f.result === 'Warning' || f.result === 'Unable to Evaluate'
                          ? 'Requires Review'
                          : 'Open') as ResolutionStatus,
                    }));

                    const durationMs = Math.round(performance.now() - started);
                    const saved = await saveEvaluationRun(activeWorkspace.id, user, {
                      project,
                      target,
                      targetType,
                      canonVersions,
                      durationMs,
                      findings: preparedFindings,
                    });

                    await refreshBundle(activeWorkspace.id);
                    return { evaluation: saved.evaluation, aiWarning: data.aiError };
                  }}
                  onUpdateFindingResolution={async (
                    evaluationId,
                    findingId,
                    ruleCode,
                    resolutionStatus
                  ) => {
                    await updateFindingResolution(
                      activeWorkspace.id,
                      user,
                      evaluationId,
                      findingId,
                      ruleCode,
                      resolutionStatus
                    );
                    await refreshBundle(activeWorkspace.id);
                  }}
                  onOpenRule={(canonId, ruleId) => {
                    setSelectedCanonId(canonId);
                    setSelectedRuleId(ruleId);
                    setRoute('rule-detail');
                  }}
                />
              )}

              {route === 'integrations' && activeWorkspace && (
                <IntegrationsView
                  workspace={activeWorkspace}
                  integrations={bundle.integrations}
                  canons={bundle.canons}
                  rulesByCanon={bundle.rulesByCanon}
                  onSaveIntegration={async (input) => {
                    await upsertIntegration(activeWorkspace.id, user, input);
                    await refreshBundle(activeWorkspace.id);
                  }}
                />
              )}

              {route === 'audit' && <AuditLogView events={bundle.auditEvents} />}
            </>
          )}
        </main>
      </div>

      {/* Create Workspace Modal */}
      {showNewWorkspace && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateWorkspaceSubmit}
            className="w-full max-w-md border border-[#282E3B] bg-[#11141B] rounded-lg overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#E6EDF3]">Create Workspace</h2>
              <button
                type="button"
                onClick={() => setShowNewWorkspace(false)}
                className="text-[#7D8590] hover:text-[#E6EDF3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Workspace Name</label>
                <input
                  required
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  placeholder="e.g., Core Platform Standards"
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                />
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Description</label>
                <textarea
                  rows={2}
                  value={newWsDesc}
                  onChange={(e) => setNewWsDesc(e.target.value)}
                  placeholder="Teams and repositories governed by this workspace..."
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[#1E232E] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowNewWorkspace(false)}
                className="px-3.5 py-1.5 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Workspace</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
