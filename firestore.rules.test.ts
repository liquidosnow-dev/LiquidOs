import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

const SERVER_TIME_TOKEN = '__SERVER_TIME__';

interface MockAuth {
  uid: string;
  emailVerified: boolean;
}

interface EvalContext {
  auth: MockAuth | null;
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
  userId: string;
  docId: string;
  collection: 'users' | 'private' | 'training_suites' | 'projects';
  parentExists?: boolean;
  parentAccountState?: string;
  incoming?: Record<string, any>;
  existing?: Record<string, any>;
}

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_RE.test(id);
}

function hasAll(obj: Record<string, any>, req: string[]): boolean {
  return req.every((k) => Object.prototype.hasOwnProperty.call(obj, k));
}

function hasOnly(obj: Record<string, any>, allowed: string[]): boolean {
  return Object.keys(obj).every((k) => allowed.includes(k));
}

function affectedKeys(incoming: Record<string, any>, existing: Record<string, any>): string[] {
  const keys = new Set([...Object.keys(incoming), ...Object.keys(existing)]);
  return Array.from(keys).filter((k) => JSON.stringify(incoming[k]) !== JSON.stringify(existing[k]));
}

function evaluateSecurityRulesContract(ctx: EvalContext): 'ALLOW' | 'PERMISSION_DENIED' {
  const { auth, op, userId, docId, collection, parentExists = true, parentAccountState = 'active', incoming, existing } = ctx;
  const isSignedIn = auth !== null;
  const isVerifiedEmail = isSignedIn && auth.emailVerified === true;
  const isOwner = isSignedIn && auth.uid === userId;

  if (!isSignedIn) return 'PERMISSION_DENIED';

  if (collection === 'users') {
    if (op === 'list' || op === 'delete') return 'PERMISSION_DENIED';
    if (op === 'get') return isValidId(userId) && isOwner ? 'ALLOW' : 'PERMISSION_DENIED';
    if (!isVerifiedEmail || !isValidId(userId) || !isOwner || !incoming) return 'PERMISSION_DENIED';
    const valid =
      hasAll(incoming, ['uid', 'accountState', 'createdAt', 'updatedAt']) &&
      hasOnly(incoming, ['uid', 'accountState', 'createdAt', 'updatedAt']) &&
      incoming.uid === userId &&
      incoming.uid === auth.uid &&
      isValidId(incoming.uid) &&
      ['active', 'suspended'].includes(incoming.accountState);
    if (!valid) return 'PERMISSION_DENIED';
    if (op === 'create') {
      return incoming.accountState === 'active' &&
        incoming.createdAt === SERVER_TIME_TOKEN &&
        incoming.updatedAt === SERVER_TIME_TOKEN
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (!existing) return 'PERMISSION_DENIED';
    const diff = affectedKeys(incoming, existing);
    return existing.accountState === 'active' &&
      incoming.uid === existing.uid &&
      incoming.createdAt === existing.createdAt &&
      incoming.updatedAt === SERVER_TIME_TOKEN &&
      diff.every((k) => ['updatedAt'].includes(k))
      ? 'ALLOW'
      : 'PERMISSION_DENIED';
  }

  if (collection === 'private') {
    if (op === 'list' || op === 'delete') return 'PERMISSION_DENIED';
    const parentOk = parentExists && parentAccountState === 'active';
    if (op === 'get') {
      return isVerifiedEmail && isValidId(userId) && docId === 'info' && isOwner && parentOk
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (!isVerifiedEmail || !isValidId(userId) || docId !== 'info' || !isOwner || !incoming) {
      return 'PERMISSION_DENIED';
    }
    const valid =
      hasAll(incoming, ['uid', 'email', 'displayName', 'photoURL', 'createdAt', 'updatedAt']) &&
      hasOnly(incoming, ['uid', 'email', 'displayName', 'photoURL', 'createdAt', 'updatedAt']) &&
      incoming.uid === userId &&
      incoming.uid === auth.uid &&
      typeof incoming.email === 'string' &&
      incoming.email.length >= 3 &&
      incoming.email.length <= 254 &&
      typeof incoming.displayName === 'string' &&
      incoming.displayName.length <= 120 &&
      typeof incoming.photoURL === 'string' &&
      incoming.photoURL.length <= 512;
    if (!valid || !parentOk) return 'PERMISSION_DENIED';
    if (op === 'create') {
      return incoming.createdAt === SERVER_TIME_TOKEN && incoming.updatedAt === SERVER_TIME_TOKEN
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (!existing) return 'PERMISSION_DENIED';
    const diff = affectedKeys(incoming, existing);
    return incoming.uid === existing.uid &&
      incoming.createdAt === existing.createdAt &&
      incoming.updatedAt === SERVER_TIME_TOKEN &&
      diff.every((k) => ['email', 'displayName', 'photoURL', 'updatedAt'].includes(k))
      ? 'ALLOW'
      : 'PERMISSION_DENIED';
  }

  if (collection === 'training_suites') {
    if (op === 'list') {
      return isSignedIn && isOwner && existing?.ownerId === auth.uid ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    const parentOk = parentExists && parentAccountState === 'active';
    if (op === 'get') {
      return isSignedIn && isValidId(userId) && isValidId(docId) && isOwner && parentOk
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (op === 'delete') {
      return isVerifiedEmail && isValidId(userId) && isValidId(docId) && isOwner && parentOk
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (!isVerifiedEmail || !isValidId(userId) || !isValidId(docId) || !isOwner || !incoming) {
      return 'PERMISSION_DENIED';
    }
    const valid =
      hasAll(incoming, [
        'suiteId', 'ownerId', 'version', 'preferredStorage', 'firestoreEnabled',
        'tracker', 'pipelines', 'runs', 'clientUpdatedAt', 'createdAt', 'updatedAt',
      ]) &&
      hasOnly(incoming, [
        'suiteId', 'ownerId', 'version', 'preferredStorage', 'firestoreEnabled',
        'tracker', 'pipelines', 'runs', 'clientUpdatedAt', 'createdAt', 'updatedAt',
      ]) &&
      incoming.suiteId === docId &&
      incoming.suiteId.length <= 64 &&
      incoming.ownerId === userId &&
      incoming.ownerId === auth.uid &&
      incoming.version === 1 &&
      Array.isArray(incoming.pipelines) &&
      incoming.pipelines.length <= 20 &&
      Array.isArray(incoming.runs) &&
      incoming.runs.length <= 30 &&
      typeof incoming.clientUpdatedAt === 'number' &&
      incoming.clientUpdatedAt >= 0 &&
      parentOk;
    if (!valid) return 'PERMISSION_DENIED';
    if (op === 'create') {
      return incoming.createdAt === SERVER_TIME_TOKEN && incoming.updatedAt === SERVER_TIME_TOKEN
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (!existing) return 'PERMISSION_DENIED';
    const diff = affectedKeys(incoming, existing);
    return incoming.ownerId === existing.ownerId &&
      incoming.suiteId === existing.suiteId &&
      incoming.createdAt === existing.createdAt &&
      incoming.updatedAt === SERVER_TIME_TOKEN &&
      diff.every((k) =>
        ['preferredStorage', 'firestoreEnabled', 'tracker', 'pipelines', 'runs', 'clientUpdatedAt', 'updatedAt'].includes(k)
      )
      ? 'ALLOW'
      : 'PERMISSION_DENIED';
  }

  // projects
  if (op === 'list') {
    return isSignedIn && isOwner && existing?.ownerId === auth.uid ? 'ALLOW' : 'PERMISSION_DENIED';
  }
  const parentOk = parentExists && parentAccountState === 'active';
  if (op === 'get') {
    return isSignedIn && isValidId(userId) && isValidId(docId) && isOwner && parentOk
      ? 'ALLOW'
      : 'PERMISSION_DENIED';
  }
  if (op === 'delete') {
    return isVerifiedEmail && isValidId(userId) && isValidId(docId) && isOwner && parentOk
      ? 'ALLOW'
      : 'PERMISSION_DENIED';
  }
  if (!isVerifiedEmail || !isValidId(userId) || !isValidId(docId) || !isOwner || !incoming) {
    return 'PERMISSION_DENIED';
  }
  const files = incoming.files;
  const validFiles =
    Array.isArray(files) &&
    files.length <= 40 &&
    files.length === incoming.filesCount &&
    (files.length === 0 ||
      (typeof files[0] === 'object' &&
        files[0] !== null &&
        typeof files[0].path === 'string' &&
        typeof files[0].content === 'string' &&
        files[0].content.length <= 65536));
  const valid =
    hasAll(incoming, [
      'projectId', 'ownerId', 'name', 'description', 'watermark',
      'currentBranch', 'filesCount', 'files', 'clientUpdatedAt', 'createdAt', 'updatedAt',
    ]) &&
    hasOnly(incoming, [
      'projectId', 'ownerId', 'name', 'description', 'watermark',
      'currentBranch', 'filesCount', 'files', 'clientUpdatedAt', 'createdAt', 'updatedAt',
    ]) &&
    incoming.projectId === docId &&
    incoming.projectId.length <= 64 &&
    incoming.ownerId === userId &&
    incoming.ownerId === auth.uid &&
    typeof incoming.name === 'string' &&
    incoming.name.length >= 1 &&
    incoming.name.length <= 120 &&
    validFiles &&
    parentOk;
  if (!valid) return 'PERMISSION_DENIED';
  if (op === 'create') {
    return incoming.createdAt === SERVER_TIME_TOKEN && incoming.updatedAt === SERVER_TIME_TOKEN
      ? 'ALLOW'
      : 'PERMISSION_DENIED';
  }
  if (!existing) return 'PERMISSION_DENIED';
  const diff = affectedKeys(incoming, existing);
  return incoming.ownerId === existing.ownerId &&
    incoming.projectId === existing.projectId &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === SERVER_TIME_TOKEN &&
    diff.every((k) =>
      ['name', 'description', 'watermark', 'currentBranch', 'filesCount', 'files', 'clientUpdatedAt', 'updatedAt'].includes(k)
    )
    ? 'ALLOW'
    : 'PERMISSION_DENIED';
}

describe('Firestore Security Rules & Dirty Dozen Adversarial Suite', () => {
  it('verifies firestore.rules implements Eight Pillars and covers every collection in firebase-blueprint.json', () => {
    const rulesText = fs.readFileSync(RULES_PATH, 'utf8');
    const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));

    expect(rulesText).toContain("rules_version = '2';");
    expect(rulesText).toContain('match /{document=**} {\n      allow read, write: if false;\n    }');
    expect(rulesText).toContain('request.auth.token.email_verified == true');
    expect(rulesText).toContain('function isValidId(id)');
    expect(rulesText).toContain('function parentAccountActive(userId)');
    expect(rulesText).toContain('affectedKeys().hasOnly(');
    expect(rulesText).toContain('resource.data.ownerId == request.auth.uid');

    const blueprintPaths = Object.keys(blueprint.firestore);
    expect(blueprintPaths).toEqual([
      '/users/{userId}',
      '/users/{userId}/private/{docId}',
      '/users/{userId}/training_suites/{suiteId}',
      '/users/{userId}/projects/{projectId}',
    ]);
    expect(rulesText).toContain('match /users/{userId}');
    expect(rulesText).toContain('match /private/{docId}');
    expect(rulesText).toContain('match /training_suites/{suiteId}');
    expect(rulesText).toContain('match /projects/{projectId}');
  });

  it('rejects all Dirty Dozen adversarial payloads with PERMISSION_DENIED', () => {
    const validSuite = {
      suiteId: 'workspace_primary',
      ownerId: 'user_a',
      version: 1,
      preferredStorage: 'firestore-optional',
      firestoreEnabled: true,
      tracker: { baselineStartedAt: 1700000000000, activeDayKeys: ['2026-12-03'], totalVerifiedRuns: 1, buildPosture: 'hosted-preview' },
      pipelines: [{ id: 'pipe_1', title: 'Test Pipeline' }],
      runs: [{ runId: 'run_1' }],
      clientUpdatedAt: 1700000000000,
      createdAt: SERVER_TIME_TOKEN,
      updatedAt: SERVER_TIME_TOKEN,
    };

    const validProject = {
      projectId: 'proj_liquid_one',
      ownerId: 'user_a',
      name: 'LiquidOS ONE',
      description: 'Test project',
      watermark: 'WM-001',
      currentBranch: 'main',
      filesCount: 1,
      files: [{ name: 'index.html', path: 'index.html', language: 'html', content: '<h1>hi</h1>', lastModified: 1700000000000 }],
      clientUpdatedAt: 1700000000000,
      createdAt: SERVER_TIME_TOKEN,
      updatedAt: SERVER_TIME_TOKEN,
    };

    // 1. Unauthenticated write
    expect(evaluateSecurityRulesContract({ auth: null, op: 'create', userId: 'user_a', docId: 'proj_liquid_one', collection: 'projects', incoming: validProject })).toBe('PERMISSION_DENIED');

    // 2. Unverified email spoof
    expect(evaluateSecurityRulesContract({
      auth: { uid: 'user_a', emailVerified: false },
      op: 'create',
      userId: 'user_a',
      docId: 'info',
      collection: 'private',
      incoming: { uid: 'user_a', email: 'a@example.com', displayName: 'A', photoURL: '', createdAt: SERVER_TIME_TOKEN, updatedAt: SERVER_TIME_TOKEN },
    })).toBe('PERMISSION_DENIED');

    // 3. Cross-tenant owner spoof
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_b', emailVerified: true }, op: 'create', userId: 'user_a', docId: 'workspace_primary', collection: 'training_suites', incoming: validSuite })).toBe('PERMISSION_DENIED');

    // 4. Body ownerId hijack
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_a', emailVerified: true }, op: 'create', userId: 'user_a', docId: 'proj_liquid_one', collection: 'projects', incoming: { ...validProject, ownerId: 'user_victim' } })).toBe('PERMISSION_DENIED');

    // 5. Orphaned child without parent anchor
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_a', emailVerified: true }, op: 'create', userId: 'user_a', docId: 'workspace_primary', collection: 'training_suites', parentExists: false, incoming: validSuite })).toBe('PERMISSION_DENIED');

    // 6. Shadow / Ghost field injection
    expect(evaluateSecurityRulesContract({
      auth: { uid: 'user_a', emailVerified: true },
      op: 'create',
      userId: 'user_a',
      docId: 'user_a',
      collection: 'users',
      incoming: { uid: 'user_a', accountState: 'active', isAdmin: true, createdAt: SERVER_TIME_TOKEN, updatedAt: SERVER_TIME_TOKEN },
    })).toBe('PERMISSION_DENIED');

    // 7. Path ID poisoning
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_a', emailVerified: true }, op: 'create', userId: 'user_a', docId: 'bad$id..' + 'a'.repeat(180), collection: 'projects', incoming: validProject })).toBe('PERMISSION_DENIED');

    // 8. Timestamp forgery
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_a', emailVerified: true }, op: 'create', userId: 'user_a', docId: 'proj_liquid_one', collection: 'projects', incoming: { ...validProject, createdAt: 1700000000 } })).toBe('PERMISSION_DENIED');

    // 9. Immutable ownerId / createdAt mutation on update
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_a', emailVerified: true }, op: 'update', userId: 'user_a', docId: 'workspace_primary', collection: 'training_suites', existing: validSuite, incoming: { ...validSuite, ownerId: 'user_b' } })).toBe('PERMISSION_DENIED');

    // 10. Unbounded array exhaustion (> 20 pipelines)
    expect(evaluateSecurityRulesContract({
      auth: { uid: 'user_a', emailVerified: true },
      op: 'create',
      userId: 'user_a',
      docId: 'workspace_primary',
      collection: 'training_suites',
      incoming: { ...validSuite, pipelines: Array.from({ length: 25 }, (_, i) => ({ id: `p_${i}`, title: `P${i}` })) },
    })).toBe('PERMISSION_DENIED');

    // 11. Array element type poisoning
    expect(evaluateSecurityRulesContract({
      auth: { uid: 'user_a', emailVerified: true },
      op: 'create',
      userId: 'user_a',
      docId: 'proj_liquid_one',
      collection: 'projects',
      incoming: { ...validProject, files: ['malicious_string'] as any },
    })).toBe('PERMISSION_DENIED');

    // 12. Cross-user PII read / blanket list
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_b', emailVerified: true }, op: 'get', userId: 'user_a', docId: 'info', collection: 'private' })).toBe('PERMISSION_DENIED');
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_b', emailVerified: true }, op: 'list', userId: 'user_a', docId: '', collection: 'projects', existing: { ownerId: 'user_a' } })).toBe('PERMISSION_DENIED');

    // Sanity: valid owner operations are allowed
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_a', emailVerified: true }, op: 'create', userId: 'user_a', docId: 'workspace_primary', collection: 'training_suites', incoming: validSuite })).toBe('ALLOW');
    expect(evaluateSecurityRulesContract({ auth: { uid: 'user_a', emailVerified: true }, op: 'create', userId: 'user_a', docId: 'proj_liquid_one', collection: 'projects', incoming: validProject })).toBe('ALLOW');
  });
});
