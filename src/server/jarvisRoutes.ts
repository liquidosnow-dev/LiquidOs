import { spawnSync } from 'node:child_process';
import type { Express, Request, Response } from 'express';
import {
  JARVIS_DEFAULT_MODEL,
  JARVIS_SETUP_COMMANDS,
  JARVIS_SOURCE_VIDEO,
  buildBrutalTruthSystemPrompt,
  buildJarvisUserPrompt,
  extractWebsiteDigest,
  type BrutalTruthMode,
  type JarvisBinaryStatus,
  type JarvisStatusSnapshot,
  type WebsiteDigest,
} from '../utils/jarvisEngine.ts';
import { checkSameOriginRequest } from '../utils/serverControlPlane.ts';
import { redactSecrets } from './connectorVault.ts';
import {
  getLlamaProvidersStatus,
  resolveLocalEndpoint,
  runLlamaProviderChat,
} from './llamaProviders.ts';
import { jarvisCritiqueSchema, validateJsonBody } from './requestSchemas.ts';
import { fetchToolPayload } from './toolHandlers.ts';

export interface JarvisRouteDeps {
  fetchFn?: typeof fetch;
  lookupFn?: Parameters<typeof fetchToolPayload>[1] extends infer D
    ? D extends { lookupFn?: infer L }
      ? L
      : never
    : never;
  probeBinaries?: () => JarvisBinaryStatus;
}

const ALLOWED_BINARY_PROBES = [
  ['ollama', 'ollama'],
  ['ffmpeg', 'ffmpeg'],
  ['python3', 'python3'],
  ['whisper', 'whisper'],
  ['faster-whisper', 'fasterWhisper'],
  ['piper', 'piper'],
  ['espeak-ng', 'espeakNg'],
] as const;

export function detectLocalJarvisBinaries(): JarvisBinaryStatus {
  const status: JarvisBinaryStatus = {
    ollama: false,
    ffmpeg: false,
    python3: false,
    whisper: false,
    fasterWhisper: false,
    piper: false,
    espeakNg: false,
  };

  for (const [bin, key] of ALLOWED_BINARY_PROBES) {
    try {
      const check = spawnSync('which', [bin], {
        stdio: 'ignore',
        timeout: 1200,
      });
      status[key] = check.status === 0;
    } catch {
      status[key] = false;
    }
  }

  // Also check if Python module `faster_whisper` is importable when no CLI wrapper is present.
  if (!status.fasterWhisper && status.python3) {
    try {
      const pyCheck = spawnSync('python3', ['-I', '-c', 'import faster_whisper'], {
        stdio: 'ignore',
        timeout: 1500,
      });
      status.fasterWhisper = pyCheck.status === 0;
    } catch {
      status.fasterWhisper = false;
    }
  }

  return status;
}

export function registerJarvisRoutes(app: Express, deps: JarvisRouteDeps = {}): void {
  const fetchFn = deps.fetchFn ?? fetch;
  const probeBinaries = deps.probeBinaries ?? detectLocalJarvisBinaries;

  app.get('/api/jarvis/status', async (_req: Request, res: Response) => {
    try {
      const [providers, binaries] = await Promise.all([
        getLlamaProvidersStatus(fetchFn),
        Promise.resolve(probeBinaries()),
      ]);

      const ollamaProvider = providers.find((p) => p.provider === 'ollama');
      const pulledModels = ollamaProvider?.localModels ?? [];
      const modelInstalled = pulledModels.some(
        (m) =>
          m === JARVIS_DEFAULT_MODEL ||
          m.startsWith('huihui_ai/qwen3-abliterated') ||
          m.startsWith('qwen3:8b')
      );

      const status: JarvisStatusSnapshot = {
        zeroCostMode: true,
        ollamaEndpoint: ollamaProvider?.endpoint || 'http://127.0.0.1:11434',
        ollamaReachable: Boolean(ollamaProvider?.reachable),
        pulledModels,
        recommendedModel: JARVIS_DEFAULT_MODEL,
        modelInstalled,
        binaries,
        note: ollamaProvider?.note || 'Start Ollama locally on 127.0.0.1:11434.',
        setupCommands: JARVIS_SETUP_COMMANDS,
      };

      return res.json({
        ok: true,
        sourceVideo: JARVIS_SOURCE_VIDEO,
        status,
      });
    } catch (err: any) {
      return res.status(500).json({
        ok: false,
        error: redactSecrets(err?.message || 'Failed to inspect local Jarvis readiness.'),
      });
    }
  });

  app.post(
    '/api/jarvis/critique',
    validateJsonBody(jarvisCritiqueSchema),
    async (req: Request, res: Response) => {
      const originCheck = checkSameOriginRequest({
        origin: typeof req.headers.origin === 'string' ? req.headers.origin : null,
        referer: typeof req.headers.referer === 'string' ? req.headers.referer : null,
        host: typeof req.headers.host === 'string' ? req.headers.host : null,
        forwardedHost:
          typeof req.headers['x-forwarded-host'] === 'string'
            ? req.headers['x-forwarded-host']
            : null,
      });
      if (!originCheck.allowed) {
        return res.status(403).json({
          ok: false,
          code: 'ERR_ORIGIN_MISMATCH',
          error: originCheck.reason || 'Cross-origin mutating request rejected.',
        });
      }

      const {
        mode,
        prompt,
        url,
        model,
        localBaseUrl,
        temperature = 0.35,
        maxTokens = 1024,
      } = req.body as {
        mode: BrutalTruthMode;
        prompt: string;
        url?: string;
        model?: string;
        localBaseUrl?: string;
        temperature?: number;
        maxTokens?: number;
      };

      let resolvedEndpoint: string;
      try {
        resolvedEndpoint = resolveLocalEndpoint(localBaseUrl);
      } catch (err: any) {
        return res.status(400).json({
          ok: false,
          code: 'ERR_NON_LOOPBACK_ENDPOINT',
          error: redactSecrets(err?.message || 'Only loopback Ollama endpoints are allowed.'),
        });
      }

      let websiteDigest: WebsiteDigest | null = null;
      if (url && url.trim()) {
        const fetched = await fetchToolPayload(
          { url: url.trim() },
          { fetchImpl: fetchFn, lookupFn: deps.lookupFn }
        );
        if (!fetched.body.success) {
          return res.status(fetched.statusCode === 400 ? 400 : 502).json({
            ok: false,
            code: fetched.statusCode === 400 ? 'ERR_URL_BLOCKED' : 'ERR_WEBSITE_FETCH_FAILED',
            error: redactSecrets(fetched.body.error || 'Could not safely fetch target website URL.'),
          });
        }
        const rawText =
          typeof fetched.body.data === 'string'
            ? fetched.body.data
            : JSON.stringify(fetched.body.data ?? '');
        websiteDigest = extractWebsiteDigest(rawText, fetched.body.url || url.trim());
      }

      const systemPrompt = buildBrutalTruthSystemPrompt(mode);
      const userPrompt = buildJarvisUserPrompt({
        mode,
        prompt,
        websiteDigest,
      });

      const targetModel = model?.trim() || JARVIS_DEFAULT_MODEL;
      const result = await runLlamaProviderChat(
        {
          provider: 'ollama',
          model: targetModel,
          localBaseUrl: resolvedEndpoint,
          temperature,
          maxTokens,
          maxRetries: 0,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        },
        fetchFn
      );

      if (!result.ok) {
        const offline = result.statusCode === 503 || result.statusCode === 504;
        return res.status(offline ? 503 : result.statusCode).json({
          ok: false,
          code: offline ? 'OLLAMA_OFFLINE' : 'ERR_OLLAMA_INFERENCE',
          error: offline
            ? `Local Ollama is unreachable at ${resolvedEndpoint}. No fake completion was generated.`
            : redactSecrets(result.error),
          ollamaEndpoint: resolvedEndpoint,
          model: targetModel,
          websiteDigest,
          systemPrompt,
          setupCommands: JARVIS_SETUP_COMMANDS,
        });
      }

      return res.json({
        ok: true,
        provider: 'ollama',
        zeroCostMode: true,
        ollamaEndpoint: resolvedEndpoint,
        mode,
        model: result.model,
        text: result.text,
        attempts: result.attempts,
        websiteDigest,
      });
    }
  );
}
