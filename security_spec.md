# LiquidOS ONE — Firestore Security Specification

## Phase 0 Security Invariants
1. **Default Deny**: All unmatched paths explicitly deny `read, write`. Top-level un-scoped `/private`, `/training_suites`, `/projects`, `/preferences`, `/connectors`, `/chat_threads` are explicitly denied.
2. **Email Verification Gate**: All writes (and PII/preferences/connector/chat reads) require `request.auth != null && request.auth.token.email_verified == true`.
3. **Owner & Active Account Isolation**: All user subcollections require `request.auth.uid == userId` AND `get(/databases/$(database)/documents/users/$(userId)).data.accountState == 'active'`.
4. **No PII on Root User Document**: `/users/{userId}` holds only `uid`, `accountState`, `createdAt`, `updatedAt`. All PII (`email`, `displayName`, `photoURL`) is confined strictly to `/users/{userId}/private/info`.
5. **No Connector Secrets in Firestore**: `/users/{userId}/connectors/{connectorId}` permits only non-secret status metadata (`status`, `label`, `keyLast4`, `itemCount`, `lastCheckedAt`). Any client payload attempting to persist `token`, `apiKey`, `secret`, `refreshToken`, or `cipherText` fails strict `hasOnly(...)` key validation.
6. **Immutable Ownership & Timestamps**:
   - `createdAt == request.time` enforced on create; `createdAt` immutable on update.
   - `updatedAt == request.time` enforced on create and update.
   - `uid`, `ownerId`, `suiteId`, `projectId`, `connectorId`, `prefId`, `threadId`, `messageId` are immutable after create and must match their path parameters.
7. **List Query Safety**: Every `allow list` evaluates owner/path ownership (`request.auth.uid == userId`) cleanly without unbounded collection-group exposure.

---

## "Dirty Dozen" Attack Payloads (Fail-Closed Rejection Matrix)

| # | Attack Vector | Target Path | Payload / Precondition | Expected Rule Verdict |
|---|---|---|---|---|
| 1 | **Null-Resource Create Bug / Ownership Spoof** | `/users/u1/projects/p1` | `create` with `{ ownerId: "attacker" }` | **DENY** (`ownerId != request.auth.uid`) |
| 2 | **Unverified Email Write** | `/users/u1` | `create` with `token.email_verified == false` | **DENY** (`isVerifiedUser()` fails) |
| 3 | **Cross-Tenant Read / List** | `/users/u2/projects/p1` | Authenticated as `u1` reading `u2` | **DENY** (`uid != userId`) |
| 4 | **PII Smuggling on Root Doc** | `/users/u1` | `create` with `{ uid: "u1", accountState: "active", email: "x@y.z", ... }` | **DENY** (`hasOnly` rejects extra `email`) |
| 5 | **Secret / API Key Persistence in Firestore** | `/users/u1/connectors/perplexity` | `create` with `{ ..., apiKey: "pplx-secret" }` | **DENY** (`hasOnly` rejects `apiKey`) |
| 6 | **Privilege Escalation via Account State Tampering** | `/users/u1` | `update` setting `accountState: "admin"` | **DENY** (`accountState in ['active']` / immutable transition) |
| 7 | **Owner Reassignment Attack** | `/users/u1/projects/p1` | `update` modifying `ownerId` from `u1` to `u2` | **DENY** (`ownerId` immutable + `affectedKeys().hasOnly(...)`) |
| 8 | **Timestamp Backdating / Forgery** | `/users/u1/chat_threads/t1` | `create` with `createdAt: "2020-01-01T00:00:00Z"` | **DENY** (`createdAt == request.time` fails) |
| 9 | **Path ID Traversal / Oversized Doc ID** | `/users/u1/projects/../../admin` | Path ID containing `.` or `..` or `>128` chars | **DENY** (`isValidId()` regex mismatch) |
| 10 | **Payload Exhaustion / Unbounded String** | `/users/u1/chat_threads/t1/messages/m1` | `content` > 32768 chars or `sender: "root"` | **DENY** (size and enum check fail) |
| 11 | **Suspended Account Bypass** | `/users/u1/training_suites/s1` | User root doc has `accountState == "suspended"` | **DENY** (`parentAccountActive(userId)` fails) |
| 12 | **Unscoped Top-Level Access** | `/private/info` | Direct read/write outside `/users/{userId}` | **DENY** (explicitly `if false`, no undefined `userId`) |
