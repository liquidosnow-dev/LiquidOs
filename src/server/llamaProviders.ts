import { redactSecrets } from './connectorVault.ts';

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
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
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
  const candidate =
    customBaseUrl?.trim() ||
    process.env.OLLAMA_BASE_URL?.trim() ||
    process.env.LM_STUDIO_BASE_URL?.trim() ||
    'http://127.0.0.1:11434';
  return assertLocalLoopbackUrl(candidate);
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
}

export async function runLlamaProviderChat(
  params: LlamaChatRequest,
  fetchFn: typeof fetch = fetch
): Promise<
  | { ok: true; provider: LlamaProviderId; model: string; text: string }
  | { ok: false; statusCode: number; error: string }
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

  const temperature =
    typeof params.temperature === 'number'
      ? Math.max(0, Math.min(2, params.temperature))
      : 0.3;
  const maxTokens =
    typeof params.maxTokens === 'number'
      ? Math.max(64, Math.min(4096, Math.round(params.maxTokens)))
      : 1024;

  let endpoint = '';
  let model = '';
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
  } else if (params.provider === 'ollama') {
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
  } else {
    return {
      ok: false,
      statusCode: 400,
      error: `Unsupported Llama provider: ${String(params.provider)}`,
    };
  }

  try {
    const resp = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: sanitizedMessages,
        temperature,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: AbortSignal.timeout(25_000),
    });

    if (resp.status === 401 || resp.status === 403) {
      return {
        ok: false,
        statusCode: resp.status,
        error: `Provider ${params.provider} rejected server credentials (HTTP ${resp.status}).`,
      };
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
      return {
        ok: false,
        statusCode: 502,
        error: `Provider ${params.provider} returned an empty completion.`,
      };
    }

    return {
      ok: true,
      provider: params.provider,
      model: json.model || model,
      text: reply,
    };
  } catch (err: any) {
    return {
      ok: false,
      statusCode: 504,
      error: redactSecrets(
        err?.message || `Failed to reach ${params.provider} inference endpoint.`
      ),
    };
  }
}
