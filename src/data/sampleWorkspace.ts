import type {
  EvaluationMethod,
  FindingResult,
  IntegrationPolicy,
  IntegrationProvider,
  IntegrationStatus,
  LifecycleStatus,
  MachineConfig,
  OverallResult,
  ResolutionStatus,
  RuleScope,
  Severity,
  TargetType,
} from '../types/canon';

export interface SampleRuleSeed {
  id: string;
  canonId: string;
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
  criteria: string[];
  compliantExample: string;
  nonCompliantExample: string;
  machineConfig?: MachineConfig;
}

export interface SampleCanonSeed {
  id: string;
  name: string;
  description: string;
  domain: string;
  version: string;
  status: LifecycleStatus;
  isTemplate: boolean;
}

export interface SampleProjectSeed {
  id: string;
  name: string;
  description: string;
  repositoryUrl: string;
  defaultBranch: string;
  language: string;
  inheritWorkspaceCanons: boolean;
}

export const SAMPLE_PROJECTS: SampleProjectSeed[] = [
  {
    id: 'proj_payments_api',
    name: 'payments-api',
    description:
      'Core settlement and card tokenization HTTP service handling merchant disbursements and webhook signatures.',
    repositoryUrl: 'https://github.com/northstar-eng/payments-api',
    defaultBranch: 'main',
    language: 'Go / TypeScript',
    inheritWorkspaceCanons: true,
  },
  {
    id: 'proj_identity_gateway',
    name: 'identity-gateway',
    description:
      'OAuth2, session rotation, and workspace RBAC policy enforcement proxy for internal and external APIs.',
    repositoryUrl: 'https://github.com/northstar-eng/identity-gateway',
    defaultBranch: 'main',
    language: 'TypeScript',
    inheritWorkspaceCanons: true,
  },
  {
    id: 'proj_ledger_worker',
    name: 'ledger-worker',
    description:
      'Asynchronous double-entry reconciliation job runner and Postgres archival worker.',
    repositoryUrl: 'https://github.com/northstar-eng/ledger-worker',
    defaultBranch: 'main',
    language: 'Go',
    inheritWorkspaceCanons: false,
  },
];

export const SAMPLE_CANONS: SampleCanonSeed[] = [
  {
    id: 'canon_api_security',
    name: 'API Security Standard',
    description:
      'Mandatory authentication, secret hygiene, and authorization invariants for every public or internal HTTP handler.',
    domain: 'Application Security',
    version: '1.4.0',
    status: 'Active',
    isTemplate: true,
  },
  {
    id: 'canon_backend_eng',
    name: 'Backend Engineering Standard',
    description:
      'Architectural boundaries, automated test coverage, and interface documentation expectations for backend services.',
    domain: 'Backend Systems',
    version: '2.1.0',
    status: 'Active',
    isTemplate: true,
  },
  {
    id: 'canon_db_design',
    name: 'Database & Query Reliability Standard',
    description:
      'Prevents unbounded table scans, missing transaction boundaries, and unindexed filter queries in production.',
    domain: 'Data Engineering',
    version: '1.2.0',
    status: 'Active',
    isTemplate: false,
  },
];

export const SAMPLE_RULES: SampleRuleSeed[] = [
  {
    id: 'rule_sec_auth_middleware',
    canonId: 'canon_api_security',
    code: 'SEC-001',
    name: 'Every API route must enforce explicit authentication and authorization',
    description:
      'All HTTP endpoints outside explicitly allowlisted health checks must invoke authentication middleware and verify caller permissions before executing business logic.',
    rationale:
      'AI coding assistants frequently scaffold new endpoints without auth guards when focused on the requested handler behavior. Unprotected routes expose tenant data immediately.',
    category: 'Security',
    severity: 'Critical',
    evaluationMethod: 'Hybrid',
    scope: 'File',
    status: 'Active',
    version: '1.2.0',
    criteria: [
      'Route registration attaches requireAuth or authenticate middleware',
      'Handler verifies resource ownership or workspace role before data access',
      'Public endpoints are documented in an explicit allowlist',
    ],
    compliantExample: `router.post('/v1/transfers', requireAuth, requireRole('treasury:write'), async (req, res) => {\n  const { workspaceId } = req.auth;\n  return transferService.create(workspaceId, req.body);\n});`,
    nonCompliantExample: `router.post('/v1/transfers', async (req, res) => {\n  // Missing auth guard and tenant ownership check\n  return transferService.create(req.body.workspaceId, req.body);\n});`,
    machineConfig: {
      fileGlob: 'src/routes/**/*.ts',
      requiredPattern: '(requireAuth|authenticate|verifyToken|authMiddleware)',
      checkType: 'required-pattern',
      minConfidence: 0.85,
    },
  },
  {
    id: 'rule_sec_no_secret_logs',
    canonId: 'canon_api_security',
    code: 'SEC-004',
    name: 'Sensitive credentials and tokens must never appear in logs',
    description:
      'Structured or console log statements must never interpolate passwords, API keys, bearer tokens, session cookies, or raw authorization headers.',
    rationale:
      'Centralized log sinks retain plaintext records for months across lower-privilege observability roles. Logging raw credentials creates persistent breach exposure.',
    category: 'Security',
    severity: 'Critical',
    evaluationMethod: 'Deterministic',
    scope: 'File',
    status: 'Active',
    version: '2.0.0',
    criteria: [
      'No logger or console call references password, secret, apiKey, or token fields directly',
      'Authorization headers are redacted prior to request metadata logging',
    ],
    compliantExample: `logger.info('token_refresh_succeeded', { userId: session.userId, tokenId: redactId(token.id) });`,
    nonCompliantExample: `console.log('Refreshing token for request:', req.headers.authorization, apiKey, password);`,
    machineConfig: {
      fileGlob: '**/*.{ts,js,go}',
      forbiddenPattern: '(console\\.log|logger\\.(info|debug|warn|error))\\([^\\n]*(password|secret|apiKey|bearer|authorization|privateKey)',
      checkType: 'forbidden-pattern',
    },
  },
  {
    id: 'rule_sec_webhook_hmac',
    canonId: 'canon_api_security',
    code: 'SEC-009',
    name: 'Incoming webhooks must verify HMAC signatures using constant-time comparison',
    description:
      'Webhook receivers must compute and validate cryptographic signatures against raw request bytes with timingSafeEqual before parsing payloads.',
    rationale:
      'Naive string equality leaks timing side-channels and unverified webhooks permit forged settlement events.',
    category: 'Security',
    severity: 'High',
    evaluationMethod: 'Deterministic',
    scope: 'Component',
    status: 'Active',
    version: '1.0.0',
    criteria: [
      'Signature verification executes before business state mutation',
      'Uses crypto.timingSafeEqual or hmac.Equal rather than === comparison',
    ],
    compliantExample: `if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {\n  return res.status(401).end();\n}`,
    nonCompliantExample: `if (req.headers['x-signature'] !== expectedSig) {\n  return res.status(401).end();\n}`,
    machineConfig: {
      fileGlob: '**/webhooks/**/*.{ts,go}',
      forbiddenPattern: 'signature\\s*(!==|===|==)\\s*',
      checkType: 'forbidden-pattern',
    },
  },
  {
    id: 'rule_be_layered_arch',
    canonId: 'canon_backend_eng',
    code: 'ARC-002',
    name: 'HTTP handlers must delegate domain logic to service modules',
    description:
      'Transport controllers may validate input and map HTTP status codes, but must not issue direct database queries or embed multi-step domain transactions.',
    rationale:
      'Keeping transport decoupled from persistence preserves testability, prevents duplicated authorization rules, and allows background workers to reuse domain services.',
    category: 'Architecture',
    severity: 'High',
    evaluationMethod: 'AI-Assisted',
    scope: 'Directory',
    status: 'Active',
    version: '1.3.0',
    criteria: [
      'Route handlers remain focused on parsing, auth context, and response serialization',
      'Persistence calls live inside repository or service modules',
    ],
    compliantExample: `export async function handlePayout(req: Request, res: Response) {\n  const input = payoutSchema.parse(req.body);\n  const result = await payoutService.initiate(req.auth.workspaceId, input);\n  return res.status(201).json(result);\n}`,
    nonCompliantExample: `export async function handlePayout(req: Request, res: Response) {\n  const row = await db.query('INSERT INTO payouts ...');\n  await stripe.transfers.create({ amount: row.amount });\n  return res.json(row);\n}`,
    machineConfig: {
      minConfidence: 0.8,
      checkType: 'semantic-architecture',
    },
  },
  {
    id: 'rule_be_tests_required',
    canonId: 'canon_backend_eng',
    code: 'TST-001',
    name: 'New behavioral logic must ship with automated unit or integration tests',
    description:
      'Any pull request adding new endpoints, state transitions, or calculation logic must include automated tests covering nominal and failure paths.',
    rationale:
      'AI-generated implementations often compile cleanly while missing subtle edge-case failures in error handling or boundary conditions.',
    category: 'Testing',
    severity: 'High',
    evaluationMethod: 'Manual Review',
    scope: 'Project',
    status: 'Active',
    version: '1.1.0',
    criteria: [
      'Nominal happy-path assertion exists',
      'At least one authorization or invalid-input failure test is present',
    ],
    compliantExample: `describe('payoutService.initiate', () => {\n  it('rejects negative disbursement amounts', async () => { ... });\n});`,
    nonCompliantExample: `// PR modifies payout calculation logic with 0 test files updated`,
  },
  {
    id: 'rule_be_docs_public_iface',
    canonId: 'canon_backend_eng',
    code: 'DOC-003',
    name: 'Public interface changes require synchronized API documentation',
    description:
      'Adding or modifying request/response fields, error codes, or exported SDK signatures must update OpenAPI specs or interface docblocks in the same change.',
    rationale:
      'Undocumented schema drift breaks downstream consumers and invalidates automated client code generation.',
    category: 'Documentation',
    severity: 'Medium',
    evaluationMethod: 'AI-Assisted',
    scope: 'Component',
    status: 'Active',
    version: '1.0.0',
    criteria: [
      'Exported function or HTTP route change matches docblock or schema specification',
      'Breaking changes include deprecation notes',
    ],
    compliantExample: `/** @throws {InsufficientFundsError} When workspace ledger balance is below amount */`,
    nonCompliantExample: `export function settleBatch(opts: { force?: boolean; mode: string }) { /* undocumented */ }`,
    machineConfig: {
      minConfidence: 0.75,
      checkType: 'semantic-docs',
    },
  },
  {
    id: 'rule_db_no_select_star',
    canonId: 'canon_db_design',
    code: 'DB-001',
    name: 'Production SQL queries must prohibit SELECT * and unbounded reads',
    description:
      'Queries must explicitly enumerate projected columns and enforce a bounded LIMIT or indexed cursor condition.',
    rationale:
      'SELECT * transfers unnecessary columns (including sensitive PII blobs) and breaks query stability when tables evolve. Unbounded queries risk memory exhaustion.',
    category: 'Database',
    severity: 'High',
    evaluationMethod: 'Deterministic',
    scope: 'File',
    status: 'Active',
    version: '1.2.0',
    criteria: [
      'No SELECT * statements in application query strings',
      'List queries include explicit LIMIT or keyset pagination predicate',
    ],
    compliantExample: `SELECT id, workspace_id, amount_cents, status FROM settlements WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 50;`,
    nonCompliantExample: `SELECT * FROM settlements WHERE status = 'pending';`,
    machineConfig: {
      fileGlob: '**/*.{ts,go,sql}',
      forbiddenPattern: 'SELECT\\s+\\*\\s+FROM',
      checkType: 'forbidden-pattern',
    },
  },
  {
    id: 'rule_db_tx_multi_write',
    canonId: 'canon_db_design',
    code: 'DB-005',
    name: 'Multi-table ledger mutations must execute inside an atomic transaction',
    description:
      'Any operation updating more than one financial or inventory record must wrap all writes in a database transaction with explicit rollback on failure.',
    rationale:
      'Partial writes leave double-entry ledgers out of balance when transient network or constraint errors occur mid-request.',
    category: 'Database',
    severity: 'Critical',
    evaluationMethod: 'AI-Assisted',
    scope: 'Component',
    status: 'Active',
    version: '1.1.0',
    criteria: [
      'All related debit and credit writes share a single transaction handle',
      'Errors trigger rollback rather than continuing partially',
    ],
    compliantExample: `await db.transaction(async (tx) => {\n  await tx.insert(debits).values(...);\n  await tx.insert(credits).values(...);\n});`,
    nonCompliantExample: `await db.insert(debits).values(...);\nawait db.insert(credits).values(...); // Unsafe if second call fails`,
    machineConfig: {
      minConfidence: 0.85,
      checkType: 'semantic-transactions',
    },
  },
];

export interface SampleEvaluationSeed {
  id: string;
  projectId: string;
  projectName: string;
  target: string;
  targetType: TargetType;
  overallResult: OverallResult;
  canonVersions: string[];
  durationMs: number;
  findings: Array<{
    id: string;
    ruleId: string;
    ruleCode: string;
    ruleName: string;
    ruleVersion: string;
    result: FindingResult;
    severity: Severity;
    evaluationMethod: EvaluationMethod;
    confidence?: number;
    explanation: string;
    evidence: string;
    location: string;
    remediation: string;
    resolutionStatus: ResolutionStatus;
  }>;
}

export const SAMPLE_EVALUATIONS: SampleEvaluationSeed[] = [
  {
    id: 'eval_pr_418',
    projectId: 'proj_identity_gateway',
    projectName: 'identity-gateway',
    target: 'PR #418 — Token Refresh & Session Handler',
    targetType: 'Pull Request',
    overallResult: 'Fail',
    canonVersions: ['API Security Standard@1.4.0', 'Backend Engineering Standard@2.1.0'],
    durationMs: 1840,
    findings: [
      {
        id: 'find_418_sec004',
        ruleId: 'rule_sec_no_secret_logs',
        ruleCode: 'SEC-004',
        ruleName: 'Sensitive credentials and tokens must never appear in logs',
        ruleVersion: '2.0.0',
        result: 'Fail',
        severity: 'Critical',
        evaluationMethod: 'Deterministic',
        confidence: 1,
        explanation:
          'Deterministic pattern check matched forbidden pattern logging raw authorization token material.',
        evidence: "Line 42: logger.debug('Refreshing session', { authorization: req.headers.authorization });",
        location: 'src/handlers/refreshSession.ts:42',
        remediation:
          'Remove authorization header from logger metadata and log only hashed sessionId.',
        resolutionStatus: 'Open',
      },
      {
        id: 'find_418_sec001',
        ruleId: 'rule_sec_auth_middleware',
        ruleCode: 'SEC-001',
        ruleName: 'Every API route must enforce explicit authentication and authorization',
        ruleVersion: '1.2.0',
        result: 'Pass',
        severity: 'Critical',
        evaluationMethod: 'Hybrid',
        confidence: 0.96,
        explanation:
          'Route registration attaches verifyRefreshToken middleware and binds session lookup to authenticated subject.',
        evidence: "router.post('/v1/sessions/refresh', verifyRefreshToken, refreshHandler);",
        location: 'src/routes/sessions.ts:18',
        remediation: 'No action required.',
        resolutionStatus: 'Resolved',
      },
      {
        id: 'find_418_arc002',
        ruleId: 'rule_be_layered_arch',
        ruleCode: 'ARC-002',
        ruleName: 'HTTP handlers must delegate domain logic to service modules',
        ruleVersion: '1.3.0',
        result: 'Warning',
        severity: 'High',
        evaluationMethod: 'AI-Assisted',
        confidence: 0.84,
        explanation:
          'Handler performs inline token expiry math and direct Redis revocation instead of delegating to SessionService.',
        evidence: 'src/handlers/refreshSession.ts lines 29-37 call redisClient.del() directly inside Express handler.',
        location: 'src/handlers/refreshSession.ts:29',
        remediation: 'Extract revocation and expiry rotation into sessionService.rotateRefreshToken().',
        resolutionStatus: 'Requires Review',
      },
      {
        id: 'find_418_tst001',
        ruleId: 'rule_be_tests_required',
        ruleCode: 'TST-001',
        ruleName: 'New behavioral logic must ship with automated unit or integration tests',
        ruleVersion: '1.1.0',
        result: 'Unable to Evaluate',
        severity: 'High',
        evaluationMethod: 'Manual Review',
        explanation: 'Requires human reviewer confirmation of test coverage in CI diff.',
        evidence: 'Manual review sign-off pending.',
        location: 'PR #418',
        remediation: 'Confirm unit tests cover expired and revoked refresh tokens.',
        resolutionStatus: 'Open',
      },
    ],
  },
  {
    id: 'eval_pr_412',
    projectId: 'proj_payments_api',
    projectName: 'payments-api',
    target: 'PR #412 — Settlement Webhook Verifier',
    targetType: 'Pull Request',
    overallResult: 'Pass',
    canonVersions: ['API Security Standard@1.4.0', 'Database & Query Reliability Standard@1.2.0'],
    durationMs: 1420,
    findings: [
      {
        id: 'find_412_sec009',
        ruleId: 'rule_sec_webhook_hmac',
        ruleCode: 'SEC-009',
        ruleName: 'Incoming webhooks must verify HMAC signatures using constant-time comparison',
        ruleVersion: '1.0.0',
        result: 'Pass',
        severity: 'High',
        evaluationMethod: 'Deterministic',
        confidence: 1,
        explanation: 'Constant-time HMAC verification confirmed via crypto.timingSafeEqual.',
        evidence: 'crypto.timingSafeEqual(Buffer.from(headerSig), expectedDigest)',
        location: 'src/webhooks/settlement.ts:24',
        remediation: 'No action required.',
        resolutionStatus: 'Resolved',
      },
      {
        id: 'find_412_db001',
        ruleId: 'rule_db_no_select_star',
        ruleCode: 'DB-001',
        ruleName: 'Production SQL queries must prohibit SELECT * and unbounded reads',
        ruleVersion: '1.2.0',
        result: 'Pass',
        severity: 'High',
        evaluationMethod: 'Deterministic',
        confidence: 1,
        explanation: 'All SQL queries specify explicit column projections and bounded LIMIT clauses.',
        evidence: 'SELECT id, amount_cents, currency FROM settlements WHERE batch_id = $1 LIMIT 100',
        location: 'src/repositories/settlementRepo.ts:51',
        remediation: 'No action required.',
        resolutionStatus: 'Resolved',
      },
    ],
  },
];

export const SAMPLE_INTEGRATIONS: Array<{
  id: string;
  provider: IntegrationProvider;
  name: string;
  status: IntegrationStatus;
  endpointOrTarget: string;
  enforcementPolicy: IntegrationPolicy;
}> = [
  {
    id: 'int_github_org',
    provider: 'GitHub',
    name: 'GitHub App — northstar-eng',
    status: 'Connected',
    endpointOrTarget: 'github.com/northstar-eng/*',
    enforcementPolicy: 'Blocking',
  },
  {
    id: 'int_cicd_actions',
    provider: 'CI/CD',
    name: 'GitHub Actions — canon-check',
    status: 'Connected',
    endpointOrTarget: '.github/workflows/canon-verify.yml',
    enforcementPolicy: 'Blocking',
  },
  {
    id: 'int_mcp_clients',
    provider: 'MCP',
    name: 'MCP Standards Server (Cursor / Claude Code)',
    status: 'Configured',
    endpointOrTarget: 'mcp://canon.internal/workspaces/northstar',
    enforcementPolicy: 'Advisory',
  },
  {
    id: 'int_rest_api',
    provider: 'REST API',
    name: 'Canon Evaluation REST API v1',
    status: 'Connected',
    endpointOrTarget: '/api/evaluate',
    enforcementPolicy: 'Read-Only',
  },
];

export const SAMPLE_CODE_SNIPPETS: Array<{
  label: string;
  target: string;
  code: string;
}> = [
  {
    label: 'Non-Compliant PR Diff (Auth Gap + Secret Log + SELECT *)',
    target: 'PR #425 — src/routes/merchantExport.ts',
    code: `import express from 'express';
const router = express.Router();

// Export merchant payout batch without auth guard
router.post('/v1/merchants/export', async (req, res) => {
  console.log('Starting export with bearer:', req.headers.authorization, req.body.apiKey);
  const rows = await db.query('SELECT * FROM settlements WHERE status = $1', ['pending']);
  await db.insert('audit_exports', { count: rows.length });
  await db.update('merchants', { lastExported: Date.now() });
  return res.json({ exported: rows });
});`,
  },
  {
    label: 'Compliant PR Diff (Auth Middleware + Redacted Logging + Explicit SQL)',
    target: 'PR #426 — src/routes/merchantExport.ts',
    code: `import express from 'express';
import { requireAuth, requireRole } from '../middleware/auth';
import { exportService } from '../services/exportService';

const router = express.Router();

/**
 * Initiates a scoped merchant settlement export.
 */
router.post('/v1/merchants/export', requireAuth, requireRole('settlements:read'), async (req, res) => {
  logger.info('settlement_export_requested', { workspaceId: req.auth.workspaceId });
  const batch = await exportService.createExport(req.auth.workspaceId, { limit: 100 });
  return res.status(200).json({ batchId: batch.id, count: batch.items.length });
});`,
  },
];
