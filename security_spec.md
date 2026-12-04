# LiquidOS ONE Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every path not explicitly matched under `/databases/{database}/documents` must deny all `read` and `write` operations.
2. **Verified Identity Ownership**: All writes require `request.auth != null && request.auth.token.email_verified == true`. Every user-scoped resource requires `userId == request.auth.uid` and `incoming().ownerId == request.auth.uid` (or `incoming().uid == request.auth.uid`).
3. **Master Gate Parent Anchor**: Subcollections (`/users/{userId}/private/{docId}`, `/users/{userId}/training_suites/{suiteId}`, `/users/{userId}/projects/{projectId}`) cannot be created or accessed unless the non-PII parent anchor `/users/{userId}` exists with `accountState == 'active'`.
4. **PII Split Isolation**: Email, displayName, and photoURL never appear on `/users/{userId}`; they live strictly in `/users/{userId}/private/info` (`docId == 'info'`), readable only by the owner (`get` only, `list` denied).
5. **Path Variable Hardening & Bounded Arrays**: All document IDs (`userId`, `docId`, `suiteId`, `projectId`) must satisfy `^[a-zA-Z0-9_\\-]+$` and `.size() <= 128`. All strings enforce explicit `.size()` ceilings matching `firebase-blueprint.json`. Lists are strictly bounded (`activeDayKeys.size() <= 366`, `pipelines.size() <= 20`, `runs.size() <= 30`, `files.size() <= 40`) with element-level type checks on index `0` when non-empty.
6. **Immutability & Server Timestamps**: `uid`, `ownerId`, `suiteId`, `projectId`, and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
7. **Action-Based Update Allowlisting**: Every `allow update` begins with `isValid[Entity](incoming())` and checks `incoming().diff(existing()).affectedKeys().hasOnly([...])`.
8. **Query Trust Prevention**: `allow list` never uses `get()` or `exists()` and explicitly enforces `resource.data.ownerId == request.auth.uid`.

---

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Context | Expected Result |
|---|---------------|-------------|-----------------------------|-----------------|
| 1 | Unauthenticated Write | `/users/user_a/projects/proj_1` | `request.auth = null` | `PERMISSION_DENIED` |
| 2 | Unverified Email Spoof | `/users/user_a/private/info` | `auth.uid = 'user_a'`, `token.email_verified = false` | `PERMISSION_DENIED` |
| 3 | Cross-Tenant Owner Spoof | `/users/user_a/training_suites/workspace_primary` | `auth.uid = 'user_b'`, `ownerId = 'user_a'` | `PERMISSION_DENIED` |
| 4 | Body `ownerId` Hijack | `/users/user_a/projects/proj_1` | `auth.uid = 'user_a'`, `ownerId = 'user_victim'` | `PERMISSION_DENIED` |
| 5 | Orphaned Child Without Parent Anchor | `/users/user_a/training_suites/workspace_primary` | `/users/user_a` missing (`exists == false`) | `PERMISSION_DENIED` |
| 6 | Shadow / Ghost Field Injection (`isAdmin`) | `/users/user_a` | `{ uid: 'user_a', accountState: 'active', isAdmin: true, ... }` | `PERMISSION_DENIED` |
| 7 | Path ID Poisoning (1.5 KB / Invalid Chars) | `/users/user_a/projects/bad$id..` | `projectId = "bad$id.." + "a".repeat(200)` | `PERMISSION_DENIED` |
| 8 | Timestamp Forgery (`createdAt != request.time`) | `/users/user_a/projects/proj_1` | `createdAt = 1700000000` (client int instead of `request.time`) | `PERMISSION_DENIED` |
| 9 | Immutable `ownerId` / `createdAt` Mutation | `/users/user_a/training_suites/workspace_primary` | Update mutating `ownerId` or `createdAt` | `PERMISSION_DENIED` |
| 10 | Unbounded Array Exhaustion (`pipelines.size() > 20`) | `/users/user_a/training_suites/workspace_primary` | `pipelines` array with 25 items | `PERMISSION_DENIED` |
| 11 | Array Element Type Poisoning (`files[0]` is string) | `/users/user_a/projects/proj_1` | `files: ["malicious_string"]` | `PERMISSION_DENIED` |
| 12 | Cross-User PII Read / Blanket List | `/users/user_a/private/info` & `list` | `auth.uid = 'user_b'` attempting `get` or `list` | `PERMISSION_DENIED` |
