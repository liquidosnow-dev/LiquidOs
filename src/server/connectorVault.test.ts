import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  disconnectConnectorToken,
  fetchGoogleDriveFiles,
  fetchSearchConsoleSites,
  getUnsealedConnectorToken,
  listSafeConnectorStatuses,
  queryPerplexitySonar,
  querySearchConsoleAnalytics,
  redactSecrets,
  saveSealedConnectorToken,
  sealSecret,
  unsealSecret,
} from './connectorVault';

describe('connectorVault AES-256-GCM & Fail-Closed Workers', () => {
  const testSecret = 'unit-test-master-key-seed-256bit';

  it('seals and unseals tokens with AES-256-GCM and rejects tampering or wrong keys', () => {
    const token = 'ya29.a0AfH6SM_test_access_token_value';
    const sealed = sealSecret(token, testSecret);
    expect(sealed.startsWith('enc_v1:')).toBe(true);
    expect(sealed).not.toContain('ya29');
    expect(unsealSecret(sealed, testSecret)).toBe(token);

    // Wrong key fails closed
    expect(() => unsealSecret(sealed, 'different-wrong-key')).toThrow();

    // Tampered ciphertext fails GCM authentication tag check
    const parts = sealed.split(':');
    parts[3] = Buffer.from('tampered-payload').toString('base64');
    expect(() => unsealSecret(parts.join(':'), testSecret)).toThrow();
  });

  it('redacts Bearer, Google, OpenRouter, HuggingFace, and Perplexity tokens from logs/errors', () => {
    const noisy =
      'Request failed with Authorization: Bearer ya29.secret_tok123 and pplx-abc1234567890 and hf_supersecret999 and ?access_token=abc987';
    const cleaned = redactSecrets(noisy);
    expect(cleaned).not.toContain('ya29.secret_tok123');
    expect(cleaned).not.toContain('pplx-abc1234567890');
    expect(cleaned).not.toContain('hf_supersecret999');
    expect(cleaned).not.toContain('abc987');
    expect(cleaned).toContain('[REDACTED]');
  });

  it('isolates vaulted tokens per user without ever returning plaintext in status payloads', () => {
    const tmpVault = path.join(os.tmpdir(), `vault-${Date.now()}.json`);
    try {
      const saved = saveSealedConnectorToken({
        ownerUid: 'user_alice',
        connectorId: 'google_drive',
        token: 'ya29.alice_secret_9876',
        explicitSecret: testSecret,
        vaultFile: tmpVault,
      });
      expect(saved.connected).toBe(true);
      expect(saved.keyLast4).toBe('9876');
      expect(JSON.stringify(saved)).not.toContain('alice_secret');

      // Different user sees disconnected
      const bobStatuses = listSafeConnectorStatuses('user_bob', tmpVault);
      expect(bobStatuses.find((c) => c.connectorId === 'google_drive')?.connected).toBe(false);

      // Same user can unseal server-side
      expect(
        getUnsealedConnectorToken({
          ownerUid: 'user_alice',
          connectorId: 'google_drive',
          explicitSecret: testSecret,
          vaultFile: tmpVault,
        })
      ).toBe('ya29.alice_secret_9876');

      disconnectConnectorToken({ ownerUid: 'user_alice', connectorId: 'google_drive', vaultFile: tmpVault });
      expect(
        getUnsealedConnectorToken({
          ownerUid: 'user_alice',
          connectorId: 'google_drive',
          explicitSecret: testSecret,
          vaultFile: tmpVault,
        })
      ).toBeNull();
    } finally {
      if (fs.existsSync(tmpVault)) fs.unlinkSync(tmpVault);
    }
  });

  it('fails closed when Drive, Search Console, or Perplexity credentials are missing or 401 expired', async () => {
    const emptyVault = path.join(os.tmpdir(), `empty-vault-${Date.now()}.json`);
    const prevPplx = process.env.PERPLEXITY_API_KEY;
    delete process.env.PERPLEXITY_API_KEY;
    try {
      const driveMissing = await fetchGoogleDriveFiles({ ownerUid: 'u1', vaultFile: emptyVault });
      expect(driveMissing.ok).toBe(false);
      if (!driveMissing.ok) {
        expect(driveMissing.statusCode).toBe(401);
        expect(driveMissing.reconnectRequired).toBe(true);
      }

      const gscMissing = await fetchSearchConsoleSites({ ownerUid: 'u1', vaultFile: emptyVault });
      expect(gscMissing.ok).toBe(false);
      if (!gscMissing.ok) {
        expect(gscMissing.statusCode).toBe(401);
        expect(gscMissing.reconnectRequired).toBe(true);
      }

      const badSite = await querySearchConsoleAnalytics({
        ownerUid: 'u1',
        accessTokenOverride: 'ya29.valid_token_mock',
        siteUrl: 'javascript:alert(1)',
        vaultFile: emptyVault,
      });
      expect(badSite.ok).toBe(false);
      if (!badSite.ok) expect(badSite.statusCode).toBe(400);

      const pplxMissing = await queryPerplexitySonar({
        ownerUid: 'u1',
        query: 'hello',
        vaultFile: emptyVault,
      });
      expect(pplxMissing.ok).toBe(false);
      if (!pplxMissing.ok) expect(pplxMissing.statusCode).toBe(401);

      // Simulate 401 expired response from Google Drive API
      const expiredMockFetch: typeof fetch = async () =>
        new Response('Unauthorized: Bearer ya29.leaked_tok', { status: 401 });
      const drive401 = await fetchGoogleDriveFiles({
        ownerUid: 'u1',
        accessTokenOverride: 'ya29.expired_token',
        fetchFn: expiredMockFetch,
        vaultFile: emptyVault,
      });
      expect(drive401.ok).toBe(false);
      if (!drive401.ok) {
        expect(drive401.reconnectRequired).toBe(true);
        expect(drive401.error).not.toContain('leaked_tok');
      }
    } finally {
      if (prevPplx !== undefined) process.env.PERPLEXITY_API_KEY = prevPplx;
      if (fs.existsSync(emptyVault)) fs.unlinkSync(emptyVault);
    }
  });
});
