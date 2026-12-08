import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type ConnectorId = 'google_drive' | 'search_console' | 'perplexity';

export interface SealedVaultEntry {
  connectorId: ConnectorId;
  ownerUid: string;
  label: string;
  cipherText: string;
  keyLast4: string;
  connectedAt: number;
  lastCheckedAt: number;
  itemCount: number;
  status: 'connected' | 'disconnected' | 'error';
  lastError?: string;
}

export interface SafeConnectorStatus {
  connectorId: ConnectorId;
  name: string;
  category: 'google' | 'third_party';
  authType: 'Google OAuth 2.0 Bearer' | 'Server Environment Secret / Sealed Vault';
  status: 'connected' | 'disconnected' | 'error';
  connected: boolean;
  envConfigured: boolean;
  keyLast4: string | null;
  itemCount: number;
  connectedAt: number | null;
  lastCheckedAt: number | null;
  reconnectRequired?: boolean;
  lastError?: string;
}

const VAULT_FILE = path.resolve(process.cwd(), '.control-plane-state', 'connector-vault.json');

// Ephemeral fallback key only held in RAM for dev runtime when CONNECTOR_ENCRYPTION_KEY is absent
let ephemeralVaultKey: Buffer | null = null;

export function resolveVaultKey(explicitSecret?: string): Buffer {
  const configured = explicitSecret || process.env.CONNECTOR_ENCRYPTION_KEY;
  if (configured && configured.trim().length > 0) {
    return crypto.createHash('sha256').update(configured.trim(), 'utf8').digest();
  }
  if (!ephemeralVaultKey) {
    ephemeralVaultKey = crypto.randomBytes(32);
  }
  return ephemeralVaultKey;
}

export function redactSecrets(raw: unknown): string {
  const input = typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw ?? '');
  return input
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/Basic\s+[A-Za-z0-9+/=]{8,}/gi, 'Basic [REDACTED]')
    .replace(/\b(ya29\.[A-Za-z0-9\-._]+|AIza[A-Za-z0-9\-_]{10,}|ghp_[A-Za-z0-9]{20,}|pplx-[A-Za-z0-9]{8,}|hf_[A-Za-z0-9]{8,}|sk-or-v1-[A-Za-z0-9]{8,}|sk-[A-Za-z0-9\-_]{12,})\b/g, '[REDACTED_TOKEN]')
    .replace(/([?&](?:key|token|access_token|api_key|secret)=)[^&\s]+/gi, '$1[REDACTED]');
}

export function sealSecret(plaintext: string, explicitSecret?: string): string {
  if (!plaintext || typeof plaintext !== 'string') {
    throw new Error('Cannot seal empty credential payload.');
  }
  const key = resolveVaultKey(explicitSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `enc_v1:${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function unsealSecret(sealed: string, explicitSecret?: string): string {
  if (!sealed || typeof sealed !== 'string' || !sealed.startsWith('enc_v1:')) {
    throw new Error('Malformed encrypted credential envelope.');
  }
  const parts = sealed.split(':');
  if (parts.length !== 4) {
    throw new Error('Corrupted AES-256-GCM envelope segment count.');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = resolveVaultKey(explicitSecret);
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const data = Buffer.from(dataB64, 'base64');
  if (iv.length !== 12 || authTag.length !== 16) {
    throw new Error('Invalid AES-256-GCM IV or authentication tag length.');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const plain = Buffer.concat([decipher.update(data), decipher.final()]);
  return plain.toString('utf8');
}

export function isValidConnectorId(id: unknown): id is ConnectorId {
  return id === 'google_drive' || id === 'search_console' || id === 'perplexity';
}

function normalizeOwnerUid(uid?: string): string {
  const cleaned = String(uid || 'anonymous_local')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || 'anonymous_local';
}

function readVaultStore(filePath = VAULT_FILE): Record<string, Record<string, SealedVaultEntry>> {
  try {
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeVaultStore(store: Record<string, Record<string, SealedVaultEntry>>, filePath = VAULT_FILE): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // ignore temp cleanup failure
    }
    throw err;
  }
}

export function saveSealedConnectorToken(params: {
  ownerUid?: string;
  connectorId: ConnectorId;
  token: string;
  label?: string;
  explicitSecret?: string;
  vaultFile?: string;
}): SafeConnectorStatus {
  const uid = normalizeOwnerUid(params.ownerUid);
  const tokenTrimmed = String(params.token || '').trim();
  if (!tokenTrimmed || tokenTrimmed.length < 6) {
    throw new Error('Credential token is missing or too short.');
  }
  const vaultFile = params.vaultFile || VAULT_FILE;
  const store = readVaultStore(vaultFile);
  if (!store[uid]) store[uid] = {};

  const cipherText = sealSecret(tokenTrimmed, params.explicitSecret);
  const now = Date.now();
  const entry: SealedVaultEntry = {
    connectorId: params.connectorId,
    ownerUid: uid,
    label: params.label || CONNECTOR_CATALOG_META[params.connectorId].name,
    cipherText,
    keyLast4: tokenTrimmed.slice(-4),
    connectedAt: now,
    lastCheckedAt: now,
    itemCount: store[uid][params.connectorId]?.itemCount || 0,
    status: 'connected',
  };
  store[uid][params.connectorId] = entry;
  writeVaultStore(store, vaultFile);

  return toSafeStatus(params.connectorId, entry);
}

export function disconnectConnectorToken(params: {
  ownerUid?: string;
  connectorId: ConnectorId;
  vaultFile?: string;
}): SafeConnectorStatus {
  const uid = normalizeOwnerUid(params.ownerUid);
  const vaultFile = params.vaultFile || VAULT_FILE;
  const store = readVaultStore(vaultFile);
  if (store[uid] && store[uid][params.connectorId]) {
    delete store[uid][params.connectorId];
    writeVaultStore(store, vaultFile);
  }
  return toSafeStatus(params.connectorId, undefined);
}

export function purgeConnectorTokens(params: {
  ownerUid?: string;
  vaultFile?: string;
}): { purgedCount: number; ownerUid: string } {
  const uid = normalizeOwnerUid(params.ownerUid);
  const vaultFile = params.vaultFile || VAULT_FILE;
  const store = readVaultStore(vaultFile);
  const existing = store[uid];
  const purgedCount = existing ? Object.keys(existing).length : 0;
  if (existing) {
    delete store[uid];
    writeVaultStore(store, vaultFile);
  }
  return { purgedCount, ownerUid: uid };
}

export function getUnsealedConnectorToken(params: {
  ownerUid?: string;
  connectorId: ConnectorId;
  explicitSecret?: string;
  vaultFile?: string;
}): string | null {
  const uid = normalizeOwnerUid(params.ownerUid);
  const vaultFile = params.vaultFile || VAULT_FILE;
  const store = readVaultStore(vaultFile);
  const entry = store[uid]?.[params.connectorId];
  if (!entry || entry.status !== 'connected') {
    return null;
  }
  try {
    return unsealSecret(entry.cipherText, params.explicitSecret);
  } catch {
    return null;
  }
}

export function markConnectorResult(params: {
  ownerUid?: string;
  connectorId: ConnectorId;
  itemCount?: number;
  error?: string;
  status?: 'connected' | 'disconnected' | 'error';
  vaultFile?: string;
}): void {
  const uid = normalizeOwnerUid(params.ownerUid);
  const vaultFile = params.vaultFile || VAULT_FILE;
  const store = readVaultStore(vaultFile);
  const entry = store[uid]?.[params.connectorId];
  if (!entry) return;
  entry.lastCheckedAt = Date.now();
  if (typeof params.itemCount === 'number') {
    entry.itemCount = Math.max(0, Math.round(params.itemCount));
  }
  if (params.error) {
    entry.lastError = redactSecrets(params.error).slice(0, 240);
  } else {
    delete entry.lastError;
  }
  if (params.status) {
    entry.status = params.status;
  }
  writeVaultStore(store, vaultFile);
}

const CONNECTOR_CATALOG_META: Record<
  ConnectorId,
  {
    name: string;
    category: 'google' | 'third_party';
    authType: 'Google OAuth 2.0 Bearer' | 'Server Environment Secret / Sealed Vault';
  }
> = {
  google_drive: {
    name: 'Google Drive Workspace',
    category: 'google',
    authType: 'Google OAuth 2.0 Bearer',
  },
  search_console: {
    name: 'Google Search Console',
    category: 'google',
    authType: 'Google OAuth 2.0 Bearer',
  },
  perplexity: {
    name: 'Perplexity Sonar',
    category: 'third_party',
    authType: 'Server Environment Secret / Sealed Vault',
  },
};

function hasEnvSecretFor(id: ConnectorId): boolean {
  if (id === 'perplexity') return Boolean(process.env.PERPLEXITY_API_KEY?.trim());
  return Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID?.trim());
}

function toSafeStatus(id: ConnectorId, entry?: SealedVaultEntry): SafeConnectorStatus {
  const meta = CONNECTOR_CATALOG_META[id];
  const envConfigured = hasEnvSecretFor(id);
  const connected = Boolean(entry && entry.status === 'connected') || (id === 'perplexity' && envConfigured);
  const status: SafeConnectorStatus['status'] = entry
    ? entry.status
    : id === 'perplexity' && envConfigured
    ? 'connected'
    : 'disconnected';

  return {
    connectorId: id,
    name: meta.name,
    category: meta.category,
    authType: meta.authType,
    status,
    connected,
    envConfigured,
    keyLast4: entry?.keyLast4 || (id === 'perplexity' && envConfigured ? process.env.PERPLEXITY_API_KEY!.trim().slice(-4) : null),
    itemCount: entry?.itemCount || 0,
    connectedAt: entry?.connectedAt || null,
    lastCheckedAt: entry?.lastCheckedAt || null,
    reconnectRequired: entry?.status === 'error',
    lastError: entry?.lastError ? redactSecrets(entry.lastError) : undefined,
  };
}

export function listSafeConnectorStatuses(ownerUid?: string, vaultFile = VAULT_FILE): SafeConnectorStatus[] {
  const uid = normalizeOwnerUid(ownerUid);
  const store = readVaultStore(vaultFile);
  const userEntries = store[uid] || {};
  return (['google_drive', 'search_console', 'perplexity'] as ConnectorId[]).map((id) =>
    toSafeStatus(id, userEntries[id])
  );
}

export interface WorkerFailure {
  ok: false;
  statusCode: number;
  reconnectRequired?: boolean;
  error: string;
}

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export async function fetchGoogleDriveFiles(params: {
  ownerUid?: string;
  accessTokenOverride?: string;
  query?: string;
  pageSize?: number;
  fetchFn?: typeof fetch;
  vaultFile?: string;
}): Promise<
  | { ok: true; files: DriveFileSummary[]; totalReturned: number }
  | WorkerFailure
> {
  const token =
    params.accessTokenOverride?.trim() ||
    getUnsealedConnectorToken({
      ownerUid: params.ownerUid,
      connectorId: 'google_drive',
      vaultFile: params.vaultFile,
    });
  if (!token) {
    return {
      ok: false,
      statusCode: 401,
      reconnectRequired: true,
      error: 'Google Drive OAuth access token is missing. Authorize Google Drive first.',
    };
  }

  const fetchImpl = params.fetchFn || fetch;
  const pageSize = Math.max(1, Math.min(50, Math.round(params.pageSize || 12)));
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('pageSize', String(pageSize));
  url.searchParams.set('fields', 'files(id,name,mimeType,modifiedTime,webViewLink)');
  if (params.query && params.query.trim()) {
    const cleanQ = params.query.trim().replace(/'/g, "\\'").slice(0, 160);
    url.searchParams.set('q', `name contains '${cleanQ}' and trashed = false`);
  } else {
    url.searchParams.set('q', 'trashed = false');
  }

  try {
    const resp = await fetchImpl(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (resp.status === 401 || resp.status === 403) {
      markConnectorResult({
        ownerUid: params.ownerUid,
        connectorId: 'google_drive',
        status: 'error',
        error: `Google Drive authorization expired (${resp.status}). Reconnect required.`,
        vaultFile: params.vaultFile,
      });
      return {
        ok: false,
        statusCode: resp.status,
        reconnectRequired: true,
        error: `Google Drive access rejected (HTTP ${resp.status}). Reconnect your Google session.`,
      };
    }

    if (!resp.ok) {
      const bodyText = redactSecrets(await resp.text().catch(() => ''));
      return {
        ok: false,
        statusCode: 502,
        error: `Google Drive API returned HTTP ${resp.status}${bodyText ? `: ${bodyText.slice(0, 140)}` : ''}`,
      };
    }

    const json = (await resp.json()) as { files?: DriveFileSummary[] };
    const files = Array.isArray(json.files) ? json.files : [];
    markConnectorResult({
      ownerUid: params.ownerUid,
      connectorId: 'google_drive',
      status: 'connected',
      itemCount: files.length,
      vaultFile: params.vaultFile,
    });
    return { ok: true, files, totalReturned: files.length };
  } catch (err: any) {
    return {
      ok: false,
      statusCode: 504,
      error: redactSecrets(err?.message || 'Google Drive request timed out.'),
    };
  }
}

export async function fetchSearchConsoleSites(params: {
  ownerUid?: string;
  accessTokenOverride?: string;
  fetchFn?: typeof fetch;
  vaultFile?: string;
}): Promise<
  | { ok: true; sites: Array<{ siteUrl: string; permissionLevel: string }> }
  | WorkerFailure
> {
  const token =
    params.accessTokenOverride?.trim() ||
    getUnsealedConnectorToken({
      ownerUid: params.ownerUid,
      connectorId: 'search_console',
      vaultFile: params.vaultFile,
    });
  if (!token) {
    return {
      ok: false,
      statusCode: 401,
      reconnectRequired: true,
      error: 'Google Search Console OAuth token is missing. Authorize Search Console first.',
    };
  }

  const fetchImpl = params.fetchFn || fetch;
  try {
    const resp = await fetchImpl('https://www.googleapis.com/webmasters/v3/sites', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (resp.status === 401 || resp.status === 403) {
      markConnectorResult({
        ownerUid: params.ownerUid,
        connectorId: 'search_console',
        status: 'error',
        error: `Search Console token rejected (${resp.status}). Reconnect required.`,
        vaultFile: params.vaultFile,
      });
      return {
        ok: false,
        statusCode: resp.status,
        reconnectRequired: true,
        error: `Search Console rejected credentials (HTTP ${resp.status}). Reconnect required.`,
      };
    }

    if (!resp.ok) {
      const bodyText = redactSecrets(await resp.text().catch(() => ''));
      return {
        ok: false,
        statusCode: 502,
        error: `Search Console API returned HTTP ${resp.status}${bodyText ? `: ${bodyText.slice(0, 140)}` : ''}`,
      };
    }

    const json = (await resp.json()) as { siteEntry?: Array<{ siteUrl: string; permissionLevel: string }> };
    const sites = Array.isArray(json.siteEntry) ? json.siteEntry : [];
    markConnectorResult({
      ownerUid: params.ownerUid,
      connectorId: 'search_console',
      status: 'connected',
      itemCount: sites.length,
      vaultFile: params.vaultFile,
    });
    return { ok: true, sites };
  } catch (err: any) {
    return {
      ok: false,
      statusCode: 504,
      error: redactSecrets(err?.message || 'Search Console request timed out.'),
    };
  }
}

export async function querySearchConsoleAnalytics(params: {
  ownerUid?: string;
  accessTokenOverride?: string;
  siteUrl: string;
  startDate?: string;
  endDate?: string;
  rowLimit?: number;
  fetchFn?: typeof fetch;
  vaultFile?: string;
}): Promise<
  | {
      ok: true;
      siteUrl: string;
      rows: Array<{ keys: string[]; clicks: number; impressions: number; ctr: number; position: number }>;
    }
  | WorkerFailure
> {
  const siteUrl = String(params.siteUrl || '').trim();
  if (!siteUrl || (!siteUrl.startsWith('https://') && !siteUrl.startsWith('http://') && !siteUrl.startsWith('sc-domain:'))) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Valid Search Console siteUrl (https://... or sc-domain:...) is required.',
    };
  }

  const token =
    params.accessTokenOverride?.trim() ||
    getUnsealedConnectorToken({
      ownerUid: params.ownerUid,
      connectorId: 'search_console',
      vaultFile: params.vaultFile,
    });
  if (!token) {
    return {
      ok: false,
      statusCode: 401,
      reconnectRequired: true,
      error: 'Google Search Console OAuth token is missing.',
    };
  }

  const endDate = params.endDate || new Date().toISOString().slice(0, 10);
  const startDate =
    params.startDate || new Date(Date.now() - 28 * 86400 * 1000).toISOString().slice(0, 10);
  const rowLimit = Math.max(1, Math.min(100, Math.round(params.rowLimit || 25)));
  const encodedSite = encodeURIComponent(siteUrl);

  const fetchImpl = params.fetchFn || fetch;
  try {
    const resp = await fetchImpl(
      `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodedSite}/searchAnalytics/query`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          startDate,
          endDate,
          dimensions: ['query', 'page'],
          rowLimit,
        }),
        signal: AbortSignal.timeout(10_000),
      }
    );

    if (resp.status === 401 || resp.status === 403) {
      return {
        ok: false,
        statusCode: resp.status,
        reconnectRequired: true,
        error: `Search Console analytics denied (HTTP ${resp.status}). Reconnect Google OAuth.`,
      };
    }

    if (!resp.ok) {
      const bodyText = redactSecrets(await resp.text().catch(() => ''));
      return {
        ok: false,
        statusCode: 502,
        error: `Search Console query failed (HTTP ${resp.status})${bodyText ? `: ${bodyText.slice(0, 140)}` : ''}`,
      };
    }

    const json = (await resp.json()) as {
      rows?: Array<{ keys: string[]; clicks: number; impressions: number; ctr: number; position: number }>;
    };
    const rows = Array.isArray(json.rows) ? json.rows : [];
    markConnectorResult({
      ownerUid: params.ownerUid,
      connectorId: 'search_console',
      status: 'connected',
      itemCount: rows.length,
      vaultFile: params.vaultFile,
    });
    return { ok: true, siteUrl, rows };
  } catch (err: any) {
    return {
      ok: false,
      statusCode: 504,
      error: redactSecrets(err?.message || 'Search Console analytics query timed out.'),
    };
  }
}

export async function queryPerplexitySonar(params: {
  ownerUid?: string;
  query: string;
  model?: string;
  fetchFn?: typeof fetch;
  vaultFile?: string;
}): Promise<
  | { ok: true; answer: string; citations: string[]; model: string }
  | WorkerFailure
> {
  const queryText = String(params.query || '').trim();
  if (!queryText) {
    return { ok: false, statusCode: 400, error: 'Search query cannot be empty.' };
  }

  const token =
    getUnsealedConnectorToken({
      ownerUid: params.ownerUid,
      connectorId: 'perplexity',
      vaultFile: params.vaultFile,
    }) || process.env.PERPLEXITY_API_KEY?.trim();

  if (!token) {
    return {
      ok: false,
      statusCode: 401,
      reconnectRequired: true,
      error: 'Perplexity Sonar credential is not configured (set PERPLEXITY_API_KEY on server or connect vault).',
    };
  }

  const model = params.model || 'sonar';
  const fetchImpl = params.fetchFn || fetch;
  try {
    const resp = await fetchImpl('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: 'Provide concise technical answers with verified web citations.',
          },
          { role: 'user', content: queryText.slice(0, 4000) },
        ],
        temperature: 0.2,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (resp.status === 401 || resp.status === 403) {
      markConnectorResult({
        ownerUid: params.ownerUid,
        connectorId: 'perplexity',
        status: 'error',
        error: `Perplexity credential rejected (HTTP ${resp.status}).`,
        vaultFile: params.vaultFile,
      });
      return {
        ok: false,
        statusCode: resp.status,
        reconnectRequired: true,
        error: `Perplexity rejected the configured key (HTTP ${resp.status}).`,
      };
    }

    if (!resp.ok) {
      const bodyText = redactSecrets(await resp.text().catch(() => ''));
      return {
        ok: false,
        statusCode: 502,
        error: `Perplexity upstream error (HTTP ${resp.status})${bodyText ? `: ${bodyText.slice(0, 140)}` : ''}`,
      };
    }

    const json = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      citations?: string[];
      model?: string;
    };
    const answer = json.choices?.[0]?.message?.content || '';
    const citations = Array.isArray(json.citations) ? json.citations : [];
    markConnectorResult({
      ownerUid: params.ownerUid,
      connectorId: 'perplexity',
      status: 'connected',
      itemCount: citations.length || 1,
      vaultFile: params.vaultFile,
    });
    return {
      ok: true,
      answer,
      citations,
      model: json.model || model,
    };
  } catch (err: any) {
    return {
      ok: false,
      statusCode: 504,
      error: redactSecrets(err?.message || 'Perplexity request timed out.'),
    };
  }
}
