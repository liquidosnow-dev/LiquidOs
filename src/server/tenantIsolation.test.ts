import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import {
  saveSealedConnectorToken,
  listSafeConnectorStatuses,
  getUnsealedConnectorToken,
  disconnectConnectorToken,
  purgeConnectorTokens,
} from './connectorVault';
import { createAuthoritativeControlPlaneEngine } from '../utils/serverControlPlane';

describe('Tenant & Workspace Isolation (T17, T26)', () => {
  const tmpDirs: string[] = [];

  afterEach(() => {
    for (const dir of tmpDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  function makeTempDir(prefix: string): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    tmpDirs.push(dir);
    return dir;
  }

  it('isolates sealed connector credentials and purge deletions per ownerUid', () => {
    const dir = makeTempDir('liquidos-vault-iso-');
    const vaultFile = path.join(dir, 'vault.json');
    const encSecret = 'unit-test-vault-master-key-0001';

    saveSealedConnectorToken({
      ownerUid: 'tenant-alice',
      connectorId: 'perplexity',
      token: 'pplx-alice-canary-token-9999',
      explicitSecret: encSecret,
      vaultFile,
    });
    saveSealedConnectorToken({
      ownerUid: 'tenant-bob',
      connectorId: 'perplexity',
      token: 'pplx-bob-canary-token-8888',
      explicitSecret: encSecret,
      vaultFile,
    });

    const aliceToken = getUnsealedConnectorToken({
      ownerUid: 'tenant-alice',
      connectorId: 'perplexity',
      explicitSecret: encSecret,
      vaultFile,
    });
    const bobToken = getUnsealedConnectorToken({
      ownerUid: 'tenant-bob',
      connectorId: 'perplexity',
      explicitSecret: encSecret,
      vaultFile,
    });
    const charlieToken = getUnsealedConnectorToken({
      ownerUid: 'tenant-charlie',
      connectorId: 'perplexity',
      explicitSecret: encSecret,
      vaultFile,
    });

    expect(aliceToken).toBe('pplx-alice-canary-token-9999');
    expect(bobToken).toBe('pplx-bob-canary-token-8888');
    expect(charlieToken).toBeNull();

    // Disconnecting or purging Alice must leave Bob untouched
    disconnectConnectorToken({
      ownerUid: 'tenant-alice',
      connectorId: 'perplexity',
      vaultFile,
    });
    const aliceStatusesAfterDisconnect = listSafeConnectorStatuses('tenant-alice', vaultFile);
    expect(aliceStatusesAfterDisconnect.find((c) => c.connectorId === 'perplexity')?.connected).toBe(false);

    const purgeRes = purgeConnectorTokens({ ownerUid: 'tenant-bob', vaultFile });
    expect(purgeRes.purgedCount).toBe(1);
    expect(
      getUnsealedConnectorToken({
        ownerUid: 'tenant-bob',
        connectorId: 'perplexity',
        explicitSecret: encSecret,
        vaultFile,
      })
    ).toBeNull();
  });

  it('prevents permit or session reuse across distinct control-plane workspaces', () => {
    const stateDir = makeTempDir('liquidos-cp-iso-');
    const engine = createAuthoritativeControlPlaneEngine({
      initialActive: true,
      stateDir,
      workspaceId: 'ws_alpha',
    });

    const alphaTok = engine.issueSessionToken({ role: 'admin', workspaceId: 'ws_alpha', actor: 'alice' }).token;
    const betaTok = engine.issueSessionToken({ role: 'admin', workspaceId: 'ws_beta', actor: 'mallory' }).token;

    const alphaCheck = engine.authorizeHttpRequest({
      method: 'GET',
      path: '/api/control-plane/audit',
      bearerToken: alphaTok,
      requestedWorkspaceId: 'ws_alpha',
    });
    expect(alphaCheck.allowed).toBe(true);

    const crossWorkspaceAttempt = engine.authorizeHttpRequest({
      method: 'GET',
      path: '/api/control-plane/audit',
      bearerToken: betaTok,
      requestedWorkspaceId: 'ws_alpha',
    });

    expect(crossWorkspaceAttempt.allowed).toBe(false);
    expect(crossWorkspaceAttempt.status).toBe(403);
    expect(crossWorkspaceAttempt.code).toBe('ERR_WORKSPACE_SCOPE_MISMATCH');
  });
});
