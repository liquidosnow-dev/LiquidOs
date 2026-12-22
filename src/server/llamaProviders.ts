import { redactSecrets } from './connectorVault.ts';
import { sanitizeEnvString } from './envSchema.ts';

export type LlamaProviderId = 'openrouter' | 'huggingface' | 'ollama';

export interface LlamaProviderStatus {
  provider: LlamaProviderId;
  label: string;
  endpoint: string;
  configured: boolean;
  reachable: boolean;
  defaultModel: string;
  localModels?: string[];
  note: string;
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function assertLocalLoopbackUrl(rawUrl: string): string {
  const cleaned = rawUrl.trim();
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x7f]/.test(cleaned)) {
    throw new Error('Local model endpoint contains disallowed control characters.');
  }
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error('Invalid local model endpoint URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Disallowed local model protocol "${parsed.protocol}". Only http/https allowed.`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials embedded inside local model URL are forbidden.');
  }
  const host = parsed.hostname.toLowerCase();
  if (!LOOPBACK_HOSTS.has(host)) {
    throw new Error(
      `Local model endpoint "${host}" blocked: only loopback hosts (127.0.0.1, localhost, ::1) are allowed.`
    );
  }
  return parsed.toString().replace(/\/+$/, '');
}

export function resolveLocalEndpoint(customBaseUrl?: string): string {
  const custom = sanitizeEnvString(customBaseUrl);
  if (custom) {
    return assertLocalLoopbackUrl(custom);
  }
  for (const envCandidate of [
    sanitizeEnvString(process.env.OLLAMA_BASE_URL),
    sanitizeEnvString(process.env.LM_STUDIO_BASE_URL),
  ]) {
    if (!envCandidate) continue;
    try {
      new URL(envCandidate);
    } catch {
      // Skip non-URL container placeholder strings injected into optional env vars.
      continue;
    }
    return assertLocalLoopbackUrl(envCandidate);
  }
  return assertLocalLoopbackUrl('http://127.0.0.1:11434');
}

export interface ProviderCircuitState {
  state: 'closed' | 'open' | 'half_open';
  consecutiveFailures: number;
  openedAtMs: number | null;
  cooldownMs: number;
}

const DEFAULT_COOLDOWN_MS = 15_000;
const FAILURE_THRESHOLD = 3;

const circuitBreakers: Record<LlamaProviderId, ProviderCircuitState> = {
  openrouter: { state: 'closed', consecutiveFailures: 0, openedAtMs: null, cooldownMs: DEFAULT_COOLDOWN_MS },
  huggingface: { state: 'closed', consecutiveFailures: 0, openedAtMs: null, cooldownMs: DEFAULT_COOLDOWN_MS },
  ollama: { state: 'closed', consecutiveFailures: 0, openedAtMs: null, cooldownMs: DEFAULT_COOLDOWN_MS },
};

export function resetLlamaCircuitBreakers(): void {
  for (const id of Object.keys(circuitBreakers) as LlamaProviderId[]) {
    circuitBreakers[id] = {
      state: 'closed',
      consecutiveFailures: 0,
      openedAtMs: null,
      cooldownMs: DEFAULT_COOLDOWN_MS,
    };
  }
}

export function getLlamaCircuitBreakerState(nowMs = Date.now()): Record<LlamaProviderId, ProviderCircuitState> {
  const snapshot = {} as Record<LlamaProviderId, ProviderCircuitState>;
  for (const id of Object.keys(circuitBreakers) as LlamaProviderId[]) {
    const entry = circuitBreakers[id];
    if (entry.state === 'open' && entry.openedAtMs !== null && nowMs - entry.openedAtMs >= entry.cooldownMs) {
      snapshot[id] = { ...entry, state: 'half_open' };
    } else {
      snapshot[id] = { ...entry };
    }
  }
  return snapshot;
}

function canAttemptProvider(provider: LlamaProviderId, nowMs: number): { allowed: boolean; state: ProviderCircuitState['state'] } {
  const entry = circuitBreakers[provider];
  if (entry.state === 'open' && entry.openedAtMs !== null) {
    if (nowMs - entry.openedAtMs >= entry.cooldownMs) {
      entry.state = 'half_open';
      return { allowed: true, state: 'half_open' };
    }
    return { allowed: false, state: 'open' };
  }
  return { allowed: true, state: entry.state };
}

function recordProviderSuccess(provider: LlamaProviderId): void {
  circuitBreakers[provider].state = 'closed';
  circuitBreakers[provider].consecutiveFailures = 0;
  circuitBreakers[provider].openedAtMs = null;
}

function recordProviderFailure(provider: LlamaProviderId, nowMs: number): void {
  const entry = circuitBreakers[provider];
  entry.consecutiveFailures += 1;
  if (entry.state === 'half_open' || entry.consecutiveFailures >= FAILURE_THRESHOLD) {
    entry.state = 'open';
    entry.openedAtMs = nowMs;
  }
}

export async function getLlamaProvidersStatus(
  fetchFn: typeof fetch = fetch
): Promise<LlamaProviderStatus[]> {
  const openRouterConfigured = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const hfConfigured = Boolean(process.env.HUGGINGFACE_API_KEY?.trim());

  let localEndpoint = 'http://127.0.0.1:11434';
  let localReachable = false;
  let localModels: string[] = [];
  let localNote = 'Start Ollama (`ollama serve`) or LM Studio local server on loopback port 11434/1234.';

  try {
    localEndpoint = resolveLocalEndpoint();
    const tagsResp = await fetchFn(`${localEndpoint}/api/tags`, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(1200),
    }).catch(() => null);

    if (tagsResp && tagsResp.ok) {
      const json = (await tagsResp.json().catch(() => ({}))) as { models?: Array<{ name?: string }> };
      localModels = (Array.isArray(json.models) ? json.models : [])
        .map((m) => String(m?.name || ''))
        .filter(Boolean)
        .slice(0, 12);
      localReachable = true;
      localNote =
        localModels.length > 0
          ? `Ollama online (${localModels.length} local model${localModels.length === 1 ? '' : 's'})`
          : 'Ollama reachable with 0 pulled models.';
    } else {
      const lmResp = await fetchFn(`${localEndpoint}/v1/models`, {
        method: 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(1200),
      }).catch(() => null);
      if (lmResp && lmResp.ok) {
        const json = (await lmResp.json().catch(() => ({}))) as { data?: Array<{ id?: string }> };
        localModels = (Array.isArray(json.data) ? json.data : [])
          .map((m) => String(m?.id || ''))
          .filter(Boolean)
          .slice(0, 12);
        localReachable = true;
        localNote = `LM Studio / OpenAI-compatible local server online (${localModels.length} models).`;
      }
    }
  } catch (err: any) {
    localNote = redactSecrets(err?.message || localNote);
  }

  return [
    {
      provider: 'openrouter',
      label: 'OpenRouter (Llama 3.3 70B)',
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      configured: openRouterConfigured,
      reachable: openRouterConfigured,
      defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
      note: openRouterConfigured
        ? 'Configured via server OPENROUTER_API_KEY.'
        : 'Set OPENROUTER_API_KEY in server environment to enable OpenRouter.',
    },
    {
      provider: 'huggingface',
      label: 'Hugging Face Router (Llama / Qwen)',
      endpoint: 'https://router.huggingface.co/v1/chat/completions',
      configured: hfConfigured,
      reachable: hfConfigured,
      defaultModel: 'meta-llama/Llama-3.1-8B-Instruct',
      note: hfConfigured
        ? 'Configured via server HUGGINGFACE_API_KEY.'
        : 'Set HUGGINGFACE_API_KEY in server environment to enable Hugging Face inference.',
    },
    {
      provider: 'ollama',
      label: 'Local Models (Ollama / LM Studio)',
      endpoint: localEndpoint,
      configured: true,
      reachable: localReachable,
      defaultModel: localModels[0] || 'llama3.2:latest',
      localModels,
      note: localNote,
    },
  ];
}

export interface LlamaChatRequest {
  provider: LlamaProviderId;
  model?: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  temperature?: number;
  maxTokens?: number;
  localBaseUrl?: string;
  maxRetries?: number;
  signal?: AbortSignal;
  nowMs?: number;
}

export async function runLlamaProviderChat(
  params: LlamaChatRequest,
  fetchFn: typeof fetch = fetch
): Promise<
  | { ok: true; provider: LlamaProviderId; model: string; text: string; attempts: number }
  | { ok: false; statusCode: number; error: string; circuitState?: ProviderCircuitState['state'] }
> {
  if (!Array.isArray(params.messages) || params.messages.length === 0) {
    return { ok: false, statusCode: 400, error: 'At least one chat message is required.' };
  }

  const sanitizedMessages = params.messages
    .slice(-16)
    .map((m) => ({
      role: m.role === 'system' || m.role === 'assistant' ? m.role : ('user' as const),
      content: String(m.content || '').slice(0, 16000),
    }))
    .filter((m) => m.content.trim().length > 0);

  if (sanitizedMessages.length === 0) {
    return { ok: false, statusCode: 400, error: 'Chat messages cannot be empty.' };
  }

  if (params.provider !== 'openrouter' && params.provider !== 'huggingface' && params.provider !== 'ollama') {
    return {
      ok: false,
      statusCode: 400,
      error: `Unsupported Llama provider: ${String(params.provider)}`,
    };
  }

  const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
  const cb = canAttemptProvider(params.provider, nowMs);
  if (!cb.allowed) {
    return {
      ok: false,
      statusCode: 503,
      circuitState: cb.state,
      error: `Provider ${params.provider} circuit breaker is open; wait for cooldown recovery.`,
    };
  }

  if (params.signal?.aborted) {
    return { ok: false, statusCode: 499, error: 'Inference request was cancelled before dispatch.' };
  }

  const temperature =
    typeof params.temperature === 'number'
      ? Math.max(0, Math.min(2, params.temperature))
      : 0.3;
  const maxTokens =
    typeof params.maxTokens === 'number'
      ? Math.max(64, Math.min(4096, Math.round(params.maxTokens)))
      : 1024;
  const retryBudget = Math.max(0, Math.min(1, Math.round(params.maxRetries ?? 1)));

  let endpoint: string;
  let model: string;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (params.provider === 'openrouter') {
    const apiKey = process.env.OPENROUTER_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        statusCode: 401,
        error: 'OpenRouter is not configured on the server (set OPENROUTER_API_KEY).',
      };
    }
    endpoint = 'https://openrouter.ai/api/v1/chat/completions';
    model = params.model?.trim() || 'meta-llama/llama-3.3-70b-instruct:free';
    headers['Authorization'] = `Bearer ${apiKey}`;
    headers['X-Title'] = 'LiquidOS ONE';
  } else if (params.provider === 'huggingface') {
    const apiKey = process.env.HUGGINGFACE_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        statusCode: 401,
        error: 'Hugging Face inference is not configured on the server (set HUGGINGFACE_API_KEY).',
      };
    }
    endpoint = 'https://router.huggingface.co/v1/chat/completions';
    model = params.model?.trim() || 'meta-llama/Llama-3.1-8B-Instruct';
    headers['Authorization'] = `Bearer ${apiKey}`;
  } else {
    try {
      const base = resolveLocalEndpoint(params.localBaseUrl);
      endpoint = `${base}/v1/chat/completions`;
    } catch (err: any) {
      return {
        ok: false,
        statusCode: 400,
        error: redactSecrets(err?.message || 'Invalid local loopback URL.'),
      };
    }
    model = params.model?.trim() || 'llama3.2:latest';
  }

  let lastFailure: { ok: false; statusCode: number; error: string } = {
    ok: false,
    statusCode: 504,
    error: `Failed to reach ${params.provider} inference endpoint.`,
  };

  for (let attempt = 1; attempt <= retryBudget + 1; attempt++) {
    if (params.signal?.aborted) {
      return { ok: false, statusCode: 499, error: 'Inference request was cancelled.' };
    }

    const timeoutSignal = AbortSignal.timeout(25_000);
    const signal = params.signal ? AbortSignal.any([params.signal, timeoutSignal]) : timeoutSignal;

    try {
      const resp = await fetchFn(endpoint, {
        method: 'POST',
        headers,
        redirect: 'error',
        body: JSON.stringify({
          model,
          messages: sanitizedMessages,
          temperature,
          max_tokens: maxTokens,
          stream: false,
        }),
        signal,
      });

      if (resp.status === 401 || resp.status === 403) {
        recordProviderFailure(params.provider, nowMs);
        return {
          ok: false,
          statusCode: resp.status,
          error: `Provider ${params.provider} rejected server credentials (HTTP ${resp.status}).`,
        };
      }

      if (resp.status === 429 || resp.status >= 500) {
        const text = redactSecrets(await resp.text().catch(() => ''));
        lastFailure = {
          ok: false,
          statusCode: resp.status === 429 ? 429 : 502,
          error: `Provider ${params.provider} returned HTTP ${resp.status}${text ? `: ${text.slice(0, 140)}` : ''}`,
        };
        if (resp.status !== 429 && attempt <= retryBudget) {
          continue;
        }
        recordProviderFailure(params.provider, nowMs);
        return lastFailure;
      }

      if (!resp.ok) {
        const text = redactSecrets(await resp.text().catch(() => ''));
        return {
          ok: false,
          statusCode: 502,
          error: `Provider ${params.provider} returned HTTP ${resp.status}${text ? `: ${text.slice(0, 140)}` : ''}`,
        };
      }

      const json = (await resp.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string } }>;
      };
      const reply = json.choices?.[0]?.message?.content || '';
      if (!reply.trim()) {
        recordProviderFailure(params.provider, nowMs);
        return {
          ok: false,
          statusCode: 502,
          error: `Provider ${params.provider} returned an empty completion.`,
        };
      }

      recordProviderSuccess(params.provider);
      return {
        ok: true,
        provider: params.provider,
        model: json.model || model,
        text: reply,
        attempts: attempt,
      };
    } catch (err: any) {
      if (params.signal?.aborted) {
        return { ok: false, statusCode: 499, error: 'Inference request was cancelled.' };
      }
      lastFailure = {
        ok: false,
        statusCode: 504,
        error: redactSecrets(
          err?.message || `Failed to reach ${params.provider} inference endpoint.`
        ),
      };
      if (attempt <= retryBudget) {
        continue;
      }
    }
  }

  recordProviderFailure(params.provider, nowMs);
  return lastFailure;
}
