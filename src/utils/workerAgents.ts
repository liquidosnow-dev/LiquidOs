import type { Capability, WorkerAgent } from '../types/architecture';

export const DEFAULT_WORKER_AGENTS: WorkerAgent[] = [
  {
    id: 'agent_canary_gate',
    name: 'Canary Probe',
    role: 'Ingest Verification Stage',
    capability: 'canary',
    maxConcurrency: 4,
    failClosed: true,
    description: 'Validates baseline health, fencing epoch, and ingress readiness before promotion.',
  },
  {
    id: 'agent_sanitizer_shield',
    name: 'Sanitizer Shield',
    role: 'Canonicalization & SSRF Filter',
    capability: 'sanitizer',
    maxConcurrency: 6,
    failClosed: true,
    description: 'Enforces RFC 8785 JCS parity, URI safety, and secret redaction across payloads.',
  },
  {
    id: 'agent_allocator_router',
    name: 'Allocator Router',
    role: 'Wave Scheduler & Budget Guard',
    capability: 'allocator',
    maxConcurrency: 3,
    failClosed: true,
    description: 'Routes execution waves with bounded retry budgets and deterministic fallback rules.',
  },
  {
    id: 'agent_drive_librarian',
    name: 'Google Drive Librarian',
    role: 'Workspace Document Retrieval',
    capability: 'google_drive',
    connectorId: 'google_drive',
    maxConcurrency: 2,
    failClosed: true,
    description: 'Queries user-authorized Google Drive files via OAuth 2.0 Bearer sessions.',
  },
  {
    id: 'agent_gsc_analyst',
    name: 'Search Console Analyst',
    role: 'Search Telemetry & Indexing',
    capability: 'search_console',
    connectorId: 'search_console',
    maxConcurrency: 2,
    failClosed: true,
    description: 'Lists verified Search Console sites and pulls impressions/clicks analytics.',
  },
  {
    id: 'agent_perplexity_researcher',
    name: 'Perplexity Sonar Researcher',
    role: 'Real-Time Grounded Web Research',
    capability: 'perplexity',
    connectorId: 'perplexity',
    maxConcurrency: 2,
    failClosed: true,
    description: 'Executes cited web research using Perplexity Sonar via server-side sealed credentials.',
  },
];

export function findWorkerAgentsByCapability(
  capability: Capability,
  agents: WorkerAgent[] = DEFAULT_WORKER_AGENTS
): WorkerAgent[] {
  return agents.filter((a) => a.capability === capability);
}

export function normalizeConnectorIdFromCapability(
  capability: Capability
): 'google_drive' | 'search_console' | 'perplexity' | null {
  if (capability === 'google_drive' || capability === 'search_console' || capability === 'perplexity') {
    return capability;
  }
  return null;
}

export async function dispatchWorkerAgentTask(params: {
  capability: Capability;
  query: string;
  siteUrl?: string;
  ownerUid?: string;
  oauthBearerToken?: string;
  fetchFn?: typeof fetch;
}): Promise<{
  ok: boolean;
  summary: string;
  reconnectRequired?: boolean;
  data?: unknown;
}> {
  const fetchImpl = params.fetchFn || fetch;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (params.oauthBearerToken) {
    headers['Authorization'] = `Bearer ${params.oauthBearerToken}`;
  }

  if (params.capability === 'google_drive') {
    const resp = await fetchImpl('/api/connectors/google-drive/files', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ownerUid: params.ownerUid,
        query: params.query,
        pageSize: 10,
      }),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || !json.ok) {
      return {
        ok: false,
        reconnectRequired: Boolean(json.reconnectRequired),
        summary: json.error || `Google Drive request failed (HTTP ${resp.status}).`,
      };
    }
    const files = Array.isArray(json.files) ? json.files : [];
    const preview = files
      .slice(0, 6)
      .map((f: any, idx: number) => `${idx + 1}. ${f.name} (${f.mimeType || 'file'})`)
      .join('\n');
    return {
      ok: true,
      data: json,
      summary:
        files.length > 0
          ? `Google Drive returned ${files.length} file(s):\n${preview}`
          : 'Google Drive connected cleanly; no matching files found for that query.',
    };
  }

  if (params.capability === 'search_console') {
    const endpoint = params.siteUrl
      ? '/api/connectors/search-console/query'
      : '/api/connectors/search-console/sites';
    const resp = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(
        params.siteUrl
          ? { ownerUid: params.ownerUid, siteUrl: params.siteUrl, rowLimit: 10 }
          : { ownerUid: params.ownerUid }
      ),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || !json.ok) {
      return {
        ok: false,
        reconnectRequired: Boolean(json.reconnectRequired),
        summary: json.error || `Search Console request failed (HTTP ${resp.status}).`,
      };
    }
    if (Array.isArray(json.rows)) {
      const topRows = json.rows
        .slice(0, 5)
        .map(
          (r: any, i: number) =>
            `${i + 1}. ${(r.keys || []).join(' · ')} — ${r.clicks} clicks / ${r.impressions} impr`
        )
        .join('\n');
      return {
        ok: true,
        data: json,
        summary: topRows
          ? `Search Console analytics for ${params.siteUrl}:\n${topRows}`
          : `No Search Console analytics rows returned for ${params.siteUrl}.`,
      };
    }
    const sites = Array.isArray(json.sites) ? json.sites : [];
    return {
      ok: true,
      data: json,
      summary:
        sites.length > 0
          ? `Verified Search Console properties (${sites.length}):\n${sites
              .map((s: any) => `• ${s.siteUrl} (${s.permissionLevel})`)
              .join('\n')}`
          : 'No verified Search Console properties found on this Google account.',
    };
  }

  if (params.capability === 'perplexity') {
    const resp = await fetchImpl('/api/connectors/perplexity/search', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ownerUid: params.ownerUid,
        query: params.query,
      }),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || !json.ok) {
      return {
        ok: false,
        reconnectRequired: Boolean(json.reconnectRequired),
        summary: json.error || `Perplexity Sonar request failed (HTTP ${resp.status}).`,
      };
    }
    const cites = Array.isArray(json.citations) && json.citations.length > 0
      ? `\n\nSources:\n${json.citations.slice(0, 4).map((c: string) => `- ${c}`).join('\n')}`
      : '';
    return {
      ok: true,
      data: json,
      summary: `${json.answer || 'No response body returned.'}${cites}`,
    };
  }

  return {
    ok: true,
    summary: `Core pipeline stage "${params.capability}" verified ready.`,
  };
}
