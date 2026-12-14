/**
 * Canon Firestore Security Rules Verification Suite (Phase 0 TDD)
 * Validates all 12 Dirty Dozen adversarial payloads against firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  notes: string;
}

export const DIRTY_DOZEN_SPECS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Unverified Email Spoof',
    operation: 'create',
    path: '/users/user_a',
    expected: 'PERMISSION_DENIED',
    notes: 'Rejects write when request.auth.token.email_verified is false.'
  },
  {
    id: 'DD-02',
    name: 'PII Cross-Read',
    operation: 'get',
    path: '/users/user_a',
    expected: 'PERMISSION_DENIED',
    notes: 'User B cannot read User A private profile containing email.'
  },
  {
    id: 'DD-03',
    name: 'Blanket User Scrape',
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
    notes: 'List queries on /users are permanently blocked.'
  },
  {
    id: 'DD-04',
    name: 'Shadow Field Injection',
    operation: 'create',
    path: '/workspaces/ws_1',
    expected: 'PERMISSION_DENIED',
    notes: 'Rejects extra unapproved field isEnterprise: true via keys().hasOnly().'
  },
  {
    id: 'DD-05',
    name: 'Owner Spoofing',
    operation: 'create',
    path: '/workspaces/ws_1',
    expected: 'PERMISSION_DENIED',
    notes: 'Rejects workspace creation when ownerId != request.auth.uid.'
  },
  {
    id: 'DD-06',
    name: 'ID Poisoning',
    operation: 'create',
    path: '/workspaces/ws_1/projects/' + 'a'.repeat(200),
    expected: 'PERMISSION_DENIED',
    notes: 'isValidId() blocks oversized or malformed document IDs.'
  },
  {
    id: 'DD-07',
    name: 'Orphaned Sub-Resource',
    operation: 'create',
    path: '/workspaces/nonexistent_ws/projects/proj_1',
    expected: 'PERMISSION_DENIED',
    notes: 'Master Gate rejects subcollection write when parent workspace does not exist.'
  },
  {
    id: 'DD-08',
    name: 'Cross-Workspace Leakage',
    operation: 'list',
    path: '/workspaces/ws_a/canons',
    expected: 'PERMISSION_DENIED',
    notes: 'Non-member User B cannot list Canons belonging to Workspace A.'
  },
  {
    id: 'DD-09',
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/workspaces/ws_1/canons/canon_1/rules/rule_1',
    expected: 'PERMISSION_DENIED',
    notes: 'Rejects client-forged createdAt timestamp != request.time.'
  },
  {
    id: 'DD-10',
    name: 'Audit Trail Tampering',
    operation: 'delete',
    path: '/workspaces/ws_1/auditEvents/evt_1',
    expected: 'PERMISSION_DENIED',
    notes: 'Audit events are strictly append-only; update and delete always fail.'
  },
  {
    id: 'DD-11',
    name: 'Invalid Enum Injection',
    operation: 'create',
    path: '/workspaces/ws_1/canons/canon_1/rules/rule_1',
    expected: 'PERMISSION_DENIED',
    notes: 'Rejects invalid severity enum value outside Critical/High/Medium/Low/Informational.'
  },
  {
    id: 'DD-12',
    name: 'Unbounded Criteria Array',
    operation: 'create',
    path: '/workspaces/ws_1/canons/canon_1/rules/rule_1',
    expected: 'PERMISSION_DENIED',
    notes: 'Total Array Guarding rejects criteria lists exceeding 20 elements.'
  }
];
