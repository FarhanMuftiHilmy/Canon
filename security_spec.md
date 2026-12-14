# Canon Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict User Isolation (PII)**: `/users/{userId}` stores email PII and may only be read (`get`), created, or updated by `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`). Blanket list queries on `/users` are permanently denied.
2. **Workspace Ownership & Master Gate**: Every subcollection under `/workspaces/{workspaceId}` (`members`, `projects`, `canons`, `rules`, `versions`, `projectCanons`, `evaluations`, `findings`, `integrations`, `auditEvents`) must verify that the parent `/workspaces/{workspaceId}` exists and that `request.auth.uid` is the workspace `ownerId` (or holds a valid member doc in `members/{uid}`).
3. **Immutable Ownership & Parent References**: `ownerId`, `workspaceId`, `canonId`, `projectId`, `evaluationId`, `ruleId`, and `createdAt` must never change after creation.
4. **Temporal Integrity**: All `createdAt`, `updatedAt`, `joinedAt`, `startedAt`, `completedAt`, and `timestamp` fields must equal `request.time` on creation/update.
5. **Append-Only Governance Trails**: `RuleVersion` snapshots and `AuditEvent` logs are immutable once created (`allow update, delete: if false` on audit events and rule version snapshots).
6. **Strict Schema & Bounds**: Every string has `.size()` caps, IDs match `^[a-zA-Z0-9_\-]+$`, enums are strictly allowlisted, and `keys().hasAll(...) && keys().hasOnly(...)` blocks shadow fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Spoof**: Write `/users/{uid}` with `email_verified: false` -> `PERMISSION_DENIED`.
2. **PII Cross-Read**: User B attempts `get` on `/users/{userA}` -> `PERMISSION_DENIED`.
3. **Blanket User Scrape**: User attempts `list` on `/users` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Create `/workspaces/{wsId}` with extra `isEnterprise: true` field -> `PERMISSION_DENIED`.
5. **Owner Spoofing**: Create `/workspaces/{wsId}` setting `ownerId` to another UID -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Create `/workspaces/{wsId}/projects/{1500_char_id}` -> `PERMISSION_DENIED`.
7. **Orphaned Sub-Resource**: Create `/workspaces/nonexistent/projects/p1` -> `PERMISSION_DENIED`.
8. **Cross-Workspace Leakage**: User B attempts `list` on `/workspaces/{wsA}/canons` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create rule with client-supplied past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
10. **Audit Trail Tampering**: Owner attempts `update` or `delete` on `/workspaces/{wsId}/auditEvents/{eventId}` -> `PERMISSION_DENIED`.
11. **Invalid Enum Injection**: Create rule with `severity: "SuperCritical"` -> `PERMISSION_DENIED`.
12. **Terminal State Bypass / Unbounded Array**: Create rule with `criteria` array > 25 items -> `PERMISSION_DENIED`.
