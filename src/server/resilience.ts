export interface FetchWithRetryOptions {
  url: string;
  init?: RequestInit;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  fetchFn?: typeof fetch;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

function computeDelayMs(attempt: number, baseDelayMs: number): number {
  const exp = baseDelayMs * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * Math.max(1, Math.floor(baseDelayMs * 0.25)));
  return Math.min(10_000, exp + jitter);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted during retry backoff'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Aborted during retry backoff'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function fetchWithRetry(
  options: FetchWithRetryOptions
): Promise<{ response: Response; attempts: number }> {
  const maxRetries = Math.max(0, Math.min(5, options.maxRetries ?? 2));
  const baseDelayMs = Math.max(10, options.baseDelayMs ?? 150);
  const timeoutMs = Math.max(250, options.timeoutMs ?? 15_000);
  const fetchImpl = options.fetchFn ?? fetch;

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (options.signal?.aborted) {
      throw new Error('Request aborted before dispatch');
    }

    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = options.signal
      ? AbortSignal.any([options.signal, timeoutSignal])
      : timeoutSignal;

    try {
      const response = await fetchImpl(options.url, {
        ...options.init,
        signal: combinedSignal,
      });

      if (response.ok || !RETRYABLE_STATUS.has(response.status) || attempt === maxRetries) {
        return { response, attempts: attempt + 1 };
      }

      lastError = new Error(`HTTP ${response.status}`);
    } catch (err) {
      lastError = err;
      if (options.signal?.aborted || attempt === maxRetries) {
        throw err;
      }
    }

    await sleep(computeDelayMs(attempt, baseDelayMs), options.signal);
  }

  throw lastError instanceof Error ? lastError : new Error('fetchWithRetry exhausted attempts');
}
