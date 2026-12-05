import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');
const SPEC_PATH = path.resolve(process.cwd(), 'security_spec.md');

describe('Firestore Zero-Trust Security Rules & Blueprint Parity', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));
  const spec = fs.readFileSync(SPEC_PATH, 'utf8');

  it('enforces global default-deny and blocks unscoped top-level paths without undefined variables', () => {
    expect(rules).toContain('match /{document=**}');
    expect(rules).toContain('allow read, write: if false;');
    expect(rules).toContain('match /private/{docId}');
    expect(rules).toContain('match /training_suites/{suiteId}');
    expect(rules).toContain('match /projects/{projectId}');
    expect(rules).toContain('match /connectors/{connectorId}');
    expect(rules).toContain('match /preferences/{prefId}');
    expect(rules).toContain('match /chat_threads/{threadId}');
    // Ensure old bug (userId undefined inside /private/{docId}) is gone
    const topPrivateBlock = rules.slice(
      rules.indexOf('match /private/{docId}'),
      rules.indexOf('match /preferences/{prefId}')
    );
    expect(topPrivateBlock).not.toContain('userId');
  });

  it('requires email_verified == true and parentAccountActive on owner subcollections', () => {
    expect(rules).toContain('request.auth.token.email_verified == true');
    expect(rules).toContain('parentAccountActive(userId)');
    expect(rules).toContain('isValidId(userId)');
  });

  it('covers all blueprint Firestore paths in firestore.rules and forbids connector secrets', () => {
    const blueprintPaths = Object.keys(blueprint.firestore);
    expect(blueprintPaths).toEqual(
      expect.arrayContaining([
        '/users/{userId}',
        '/users/{userId}/private/{docId}',
        '/users/{userId}/preferences/{prefId}',
        '/users/{userId}/connectors/{connectorId}',
        '/users/{userId}/chat_threads/{threadId}',
        '/users/{userId}/chat_threads/{threadId}/messages/{messageId}',
        '/users/{userId}/training_suites/{suiteId}',
        '/users/{userId}/projects/{projectId}',
        '/test/{docId}',
      ])
    );

    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain('match /users/{userId}/private/{docId}');
    expect(rules).toContain('match /users/{userId}/preferences/{prefId}');
    expect(rules).toContain('match /users/{userId}/connectors/{connectorId}');
    expect(rules).toContain('match /users/{userId}/chat_threads/{threadId}');
    expect(rules).toContain('match /messages/{messageId}');
    expect(rules).toContain('match /users/{userId}/training_suites/{suiteId}');
    expect(rules).toContain('match /users/{userId}/projects/{projectId}');
    expect(rules).toContain('match /test/{docId}');

    // Connector metadata strictly allows non-secret keys only (no apiKey/token/secret)
    expect(rules).toContain("data.keys().hasOnly([");
    expect(rules).toContain("'keyLast4'");
    expect(rules).not.toContain("'apiKey'");
    expect(rules).not.toContain("'accessToken'");
  });

  it('enforces immutable ownership, server timestamps (request.time), and affectedKeys on update', () => {
    // Rejects resource.data check on create (only compares resource.data inside allow update)
    const createBlocks = rules.match(/allow create:[\s\S]*?;/g) || [];
    expect(createBlocks.length).toBeGreaterThanOrEqual(7);
    for (const block of createBlocks) {
      expect(block).not.toMatch(/(?<!request\.)resource\.data/);
      expect(block).toContain('request.time');
    }

    const updateBlocks = (rules.match(/allow update:[\s\S]*?;/g) || []).filter(
      (b) => !b.includes('if false;')
    );
    expect(updateBlocks.length).toBeGreaterThanOrEqual(6);
    for (const block of updateBlocks) {
      expect(block).toContain('affectedKeys().hasOnly');
      expect(block).toContain('resource.data.createdAt');
      expect(block).toContain('request.time');
    }
  });

  it('keeps all Dirty Dozen attack vectors documented in security_spec.md', () => {
    for (let i = 1; i <= 12; i++) {
      expect(spec).toContain(`| ${i} |`);
    }
  });
});
