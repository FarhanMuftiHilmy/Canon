import type { Timestamp } from 'firebase/firestore';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Informational';
export type EvaluationMethod = 'Deterministic' | 'AI-Assisted' | 'Manual Review' | 'Hybrid';
export type RuleScope = 'Workspace' | 'Project' | 'Directory' | 'File' | 'Component';
export type LifecycleStatus = 'Draft' | 'Active' | 'Deprecated';
export type EnforcementMode = 'Blocking' | 'Advisory';
export type TargetType = 'Pull Request' | 'Commit' | 'Code Snippet' | 'Repository Snapshot';
export type OverallResult = 'Pass' | 'Fail' | 'Warning' | 'Incomplete';
export type FindingResult = 'Pass' | 'Fail' | 'Warning' | 'Not Applicable' | 'Unable to Evaluate';
export type ResolutionStatus = 'Open' | 'Resolved' | 'Accepted' | 'Requires Review';
export type IntegrationProvider = 'GitHub' | 'GitLab' | 'CI/CD' | 'MCP' | 'REST API';
export type IntegrationStatus = 'Connected' | 'Configured' | 'Disconnected';
export type IntegrationPolicy = 'Blocking' | 'Advisory' | 'Read-Only';

export type AuditResourceType =
  | 'Workspace'
  | 'Project'
  | 'Canon'
  | 'Rule'
  | 'ProjectCanon'
  | 'Evaluation'
  | 'Finding'
  | 'Integration';

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  NAME_MAX: 100,
  RULE_NAME_MAX: 120,
  WORKSPACE_NAME_MAX: 80,
  SLUG_MAX: 80,
  DESC_MAX: 600,
  WORKSPACE_DESC_MAX: 400,
  RULE_DESC_MAX: 1000,
  RATIONALE_MAX: 1200,
  CATEGORY_MAX: 64,
  CODE_MAX: 32,
  VERSION_MAX: 24,
  EXAMPLE_MAX: 2500,
  CRITERIA_MAX_ITEMS: 20,
  CRITERIA_ITEM_MAX: 300,
  REPO_URL_MAX: 300,
  TARGET_MAX: 200,
  EXPLANATION_MAX: 1500,
  EVIDENCE_MAX: 2000,
  LOCATION_MAX: 200,
  REMEDIATION_MAX: 1200,
  SUMMARY_MAX: 300,
  CHANGE_SUMMARY_MAX: 400,
} as const;

export const SEVERITY_ORDER: Record<Severity, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
  Informational: 4,
};

export const RULE_CATEGORIES = [
  'Security',
  'Architecture',
  'Testing',
  'Database',
  'Documentation',
  'Performance',
  'Conventions',
] as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
  activeWorkspaceId?: string;
  seeded?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description?: string;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Project {
  id: string;
  workspaceId: string;
  ownerId: string;
  name: string;
  description: string;
  repositoryUrl?: string;
  defaultBranch?: string;
  language?: string;
  inheritWorkspaceCanons?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Canon {
  id: string;
  workspaceId: string;
  ownerId: string;
  name: string;
  description: string;
  domain?: string;
  version: string;
  status: LifecycleStatus;
  isTemplate?: boolean;
  ruleCount?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MachineConfig {
  fileGlob?: string;
  forbiddenPattern?: string;
  requiredPattern?: string;
  minConfidence?: number;
  checkType?: string;
}

export interface Rule {
  id: string;
  workspaceId: string;
  canonId: string;
  ownerId: string;
  code: string;
  name: string;
  description: string;
  rationale: string;
  category: string;
  severity: Severity;
  evaluationMethod: EvaluationMethod;
  scope: RuleScope;
  status: LifecycleStatus;
  version: string;
  criteria?: string[];
  compliantExample?: string;
  nonCompliantExample?: string;
  machineConfig?: MachineConfig;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RuleVersion {
  id: string;
  workspaceId: string;
  canonId: string;
  ruleId: string;
  ownerId: string;
  version: string;
  changeSummary: string;
  severity: Severity;
  status: LifecycleStatus;
  snapshotName?: string;
  snapshotDescription?: string;
  authorName?: string;
  createdAt?: Timestamp;
}

export interface ProjectCanon {
  id: string;
  workspaceId: string;
  ownerId: string;
  projectId: string;
  canonId: string;
  pinnedVersion: string;
  enforcementMode?: EnforcementMode;
  enabled: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface EvaluationSummary {
  passed: number;
  failed: number;
  warnings: number;
  notApplicable: number;
  unableToEvaluate: number;
  totalRules: number;
}

export interface Evaluation {
  id: string;
  workspaceId: string;
  ownerId: string;
  projectId: string;
  projectName?: string;
  target: string;
  targetType?: TargetType;
  overallResult: OverallResult;
  status: 'Running' | 'Completed' | 'Failed';
  canonVersions?: string[];
  summary: EvaluationSummary;
  durationMs?: number;
  startedAt?: Timestamp;
  completedAt?: Timestamp;
}

export interface Finding {
  id: string;
  workspaceId: string;
  ownerId: string;
  evaluationId: string;
  projectId?: string;
  ruleId: string;
  ruleCode?: string;
  ruleName?: string;
  ruleVersion: string;
  result: FindingResult;
  severity: Severity;
  evaluationMethod: EvaluationMethod;
  confidence?: number;
  explanation: string;
  evidence?: string;
  location?: string;
  remediation?: string;
  resolutionStatus: ResolutionStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Integration {
  id: string;
  workspaceId: string;
  ownerId: string;
  provider: IntegrationProvider;
  name: string;
  status: IntegrationStatus;
  endpointOrTarget?: string;
  enforcementPolicy: IntegrationPolicy;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuditEvent {
  id: string;
  workspaceId: string;
  ownerId: string;
  actorId: string;
  actorName: string;
  action: string;
  resourceType: AuditResourceType;
  resourceId: string;
  summary: string;
  timestamp?: Timestamp;
}

export type AppRoute =
  | 'dashboard'
  | 'projects'
  | 'library'
  | 'editor'
  | 'rule-detail'
  | 'evaluations'
  | 'integrations'
  | 'audit';
