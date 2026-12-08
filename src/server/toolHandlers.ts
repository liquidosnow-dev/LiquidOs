import vm from 'node:vm';
import net from 'node:net';
import dns from 'node:dns/promises';
import { spawnSync } from 'node:child_process';

export interface ExecuteToolInput {
  code: string;
  language?: string;
}

export interface ExecuteToolResult {
  success: boolean;
  runtime?: 'node:vm' | 'math-vm' | 'python3';
  result?: string | number;
  logs: string[];
  exitCode?: number;
  error?: string;
  executionTimeMs: number;
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface FetchToolInput {
  url: string;
}

export interface FetchToolResult {
  success: boolean;
  status?: number;
  url?: string;
  contentType?: string;
  data?: JsonValue;
  length?: number;
  redirectHops?: number;
  error?: string;
}

const MAX_CODE_CHARS = 64 * 1024;
const MAX_FETCH_BYTES = 15000;
const MAX_REDIRECT_HOPS = 3;

const SECRET_SCRUB_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{16,}/g,
  /pplx-[0-9A-Za-z]{8,}/g,
  /hf_[0-9A-Za-z]{8,}/g,
  /sk-or-v1-[0-9A-Za-z]{8,}/g,
  /sk-[0-9A-Za-z\-_]{12,}/g,
  /ghp_[0-9A-Za-z]{20,}/g,
  /ya29\.[0-9A-Za-z\-._]{10,}/g,
  /Bearer\s+[0-9A-Za-z\-._~+/]+=*/gi,
  /Basic\s+[A-Za-z0-9+/=]{8,}/gi,
  /([?&](?:key|token|access_token|api_key|secret)=)[^&\s]+/gi,
];

export function redactSensitiveText(input: string): string {
  let out = String(input ?? '');
  for (let i = 0; i < SECRET_SCRUB_PATTERNS.length; i++) {
    const pattern = SECRET_SCRUB_PATTERNS[i];
    if (i === SECRET_SCRUB_PATTERNS.length - 1) {
      out = out.replace(pattern, '$1[REDACTED]');
    } else {
      out = out.replace(pattern, '[REDACTED_SECRET]');
    }
  }
  return out;
}

export function isBlockedPrivateOrLoopbackIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized) return true;
  if (normalized === '::1' || normalized === '0:0:0:0:0:0:0:1' || normalized === '::') return true;
  if (
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80:') ||
    normalized.startsWith('ff') ||
    normalized.startsWith('64:ff9b:')
  ) {
    return true;
  }

  let targetV4 = normalized;
  const v4DottedMatch = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4DottedMatch) {
    targetV4 = v4DottedMatch[1];
  } else {
    const v4HexMatch = normalized.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (v4HexMatch) {
      const hi = parseInt(v4HexMatch[1], 16);
      const lo = parseInt(v4HexMatch[2], 16);
      targetV4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
    }
  }

  if (net.isIPv4(targetV4)) {
    const parts = targetV4.split('.').map((n) => parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }
  return false;
}

export async function assertSafePublicHttpUrl(
  rawUrl: string,
  lookupFn: typeof dns.lookup = dns.lookup
): Promise<URL> {
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x7f]/.test(rawUrl)) {
    throw new Error('Blocked URL containing control characters');
  }
  const parsed = new URL(rawUrl);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http and https protocols are allowed');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error(`Blocked internal/loopback hostname: ${host}`);
  }
  if (net.isIP(host)) {
    if (isBlockedPrivateOrLoopbackIp(host)) {
      throw new Error(`Blocked private or loopback IP address: ${host}`);
    }
    return parsed;
  }
  try {
    const records = await lookupFn(host, { all: true });
    for (const record of records) {
      if (isBlockedPrivateOrLoopbackIp(record.address)) {
        throw new Error(`Resolved host ${host} points to a private/loopback IP`);
      }
    }
  } catch (err: any) {
    if (
      String(err?.message || '').includes('Blocked') ||
      String(err?.message || '').includes('Resolved host')
    ) {
      throw err;
    }
  }
  return parsed;
}

export async function executeToolPayload(input: ExecuteToolInput): Promise<ExecuteToolResult> {
  const start = Date.now();
  const logs: string[] = [];

  if (!input?.code || typeof input.code !== 'string') {
    return {
      success: false,
      error: 'Code is required',
      logs,
      executionTimeMs: Date.now() - start,
    };
  }
  if (input.code.length > MAX_CODE_CHARS) {
    return {
      success: false,
      error: `Code payload exceeds ${MAX_CODE_CHARS} byte sandbox limit`,
      logs,
      executionTimeMs: Date.now() - start,
    };
  }

  const normalizedLang = String(input.language || 'javascript').trim().toLowerCase();

  try {
    if (normalizedLang === 'javascript' || normalizedLang === 'js') {
      const formatArg = (a: unknown): string => {
        if (typeof a === 'string') return redactSensitiveText(a);
        try {
          return redactSensitiveText(typeof a === 'object' ? JSON.stringify(a) : String(a));
        } catch {
          return redactSensitiveText(String(a));
        }
      };

      const sandboxConsole = {
        log: (...args: unknown[]) => logs.push(args.map(formatArg).join(' ')),
        info: (...args: unknown[]) => logs.push('[INFO] ' + args.map(formatArg).join(' ')),
        warn: (...args: unknown[]) => logs.push('[WARN] ' + args.map(formatArg).join(' ')),
        error: (...args: unknown[]) => logs.push('[ERROR] ' + args.map(formatArg).join(' ')),
      };

      const context = vm.createContext(
        {
          console: sandboxConsole,
          Math,
          Date,
          JSON,
          Array,
          Object,
          Number,
          String,
          Boolean,
          Map,
          Set,
          RegExp,
          parseInt,
          parseFloat,
          isNaN,
          isFinite,
        },
        { codeGeneration: { strings: false, wasm: false } }
      );

      const wrappedCode = `"use strict";\n(() => {\n${input.code}\n})();`;
      const script = new vm.Script(wrappedCode, { filename: 'codex-sandbox.js' });
      const result = script.runInContext(context, { timeout: 2000 });
      const executionTimeMs = Date.now() - start;

      return {
        success: true,
        runtime: 'node:vm',
        result:
          result !== undefined
            ? redactSensitiveText(typeof result === 'object' ? JSON.stringify(result) : String(result))
            : logs.length > 0
            ? logs.join('\n')
            : 'Execution completed successfully',
        logs,
        executionTimeMs,
      };
    }

    if (normalizedLang === 'math') {
      const sanitized = String(input.code).trim();
      if (!/^[0-9+\-*/().,%^ \t\neE]+$/.test(sanitized)) {
        return {
          success: false,
          error: 'Expression contains disallowed characters',
          logs,
          executionTimeMs: Date.now() - start,
        };
      }
      const normalized = sanitized.replace(/\^/g, '**');
      const val = vm.runInNewContext(`"use strict"; (${normalized})`, Object.create(null), {
        timeout: 500,
      });
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        return {
          success: false,
          error: 'Evaluation did not produce a finite number',
          logs,
          executionTimeMs: Date.now() - start,
        };
      }
      return {
        success: true,
        runtime: 'math-vm',
        result: val,
        logs: [`${sanitized} = ${val}`],
        executionTimeMs: Date.now() - start,
      };
    }

    if (normalizedLang === 'python' || normalizedLang === 'py') {
      const proc = spawnSync('python3', ['-I', '-c', input.code], {
        encoding: 'utf8',
        timeout: 4000,
        maxBuffer: 256 * 1024,
        env: {
          PATH: process.env.PATH || '/usr/bin:/bin',
          PYTHONDONTWRITEBYTECODE: '1',
        },
      });

      const executionTimeMs = Date.now() - start;
      const stdout = redactSensitiveText((proc.stdout || '').trim());
      const stderr = redactSensitiveText((proc.stderr || '').trim());
      if (stdout) {
        logs.push(...stdout.split(/\r?\n/));
      }
      if (stderr) {
        logs.push(...stderr.split(/\r?\n/).map((line) => `[STDERR] ${line}`));
      }

      if (proc.error) {
        return {
          success: false,
          runtime: 'python3',
          error: redactSensitiveText(proc.error.message || 'Python execution failed'),
          logs,
          executionTimeMs,
        };
      }

      const exitCode = typeof proc.status === 'number' ? proc.status : 1;
      return {
        success: exitCode === 0,
        runtime: 'python3',
        exitCode,
        result:
          exitCode === 0
            ? stdout || 'Python execution completed (no stdout)'
            : stderr || `Python exited with code ${exitCode}`,
        error: exitCode !== 0 ? stderr || `Python exited with code ${exitCode}` : undefined,
        logs,
        executionTimeMs,
      };
    }

    return {
      success: false,
      error: `Unsupported language: ${input.language}`,
      logs,
      executionTimeMs: Date.now() - start,
    };
  } catch (err: any) {
    return {
      success: false,
      error: redactSensitiveText(err?.message || String(err)),
      logs,
      executionTimeMs: Date.now() - start,
    };
  }
}

export async function fetchToolPayload(
  input: FetchToolInput,
  deps: {
    fetchImpl?: typeof fetch;
    lookupFn?: typeof dns.lookup;
  } = {}
): Promise<{ statusCode: number; body: FetchToolResult }> {
  const url = input?.url;
  if (!url || typeof url !== 'string') {
    return { statusCode: 400, body: { success: false, error: 'URL is required' } };
  }

  const fetchImpl = deps.fetchImpl || fetch;
  const lookupFn = deps.lookupFn || dns.lookup;

  try {
    let currentUrl = await assertSafePublicHttpUrl(url, lookupFn);
    let response: Response | null = null;
    let redirectHops = 0;

    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      response = await fetchImpl(currentUrl.toString(), {
        headers: {
          'User-Agent': 'Codex-AppBuilder-Fetcher/1.0',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(6000),
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          throw new Error(`Redirect response (${response.status}) missing Location header`);
        }
        if (hop >= MAX_REDIRECT_HOPS) {
          throw new Error(`Exceeded maximum redirect hops (${MAX_REDIRECT_HOPS})`);
        }
        const resolvedRedirect = new URL(location, currentUrl).toString();
        currentUrl = await assertSafePublicHttpUrl(resolvedRedirect, lookupFn);
        redirectHops++;
        continue;
      }
      break;
    }

    if (!response) {
      throw new Error('No response received from upstream target');
    }

    const contentType = response.headers.get('content-type') || 'text/plain';
    if (contentType.includes('application/json')) {
      const data = (await response.json()) as JsonValue;
      return {
        statusCode: 200,
        body: {
          success: response.ok,
          status: response.status,
          url: currentUrl.toString(),
          contentType: 'json',
          data,
          redirectHops,
        },
      };
    }

    const text = await response.text();
    const snippet = text.slice(0, MAX_FETCH_BYTES);
    return {
      statusCode: 200,
      body: {
        success: response.ok,
        status: response.status,
        url: currentUrl.toString(),
        contentType: contentType.split(';')[0] || 'text/html',
        data: snippet,
        length: text.length,
        redirectHops,
      },
    };
  } catch (err: any) {
    const msg = redactSensitiveText(err?.message || String(err));
    const isBlocked =
      msg.includes('Only http') ||
      msg.includes('Blocked') ||
      msg.includes('Resolved host') ||
      msg.includes('embedded credentials') ||
      msg.includes('maximum redirect') ||
      err?.name === 'TypeError';
    return {
      statusCode: isBlocked ? 400 : 200,
      body: {
        success: false,
        error: `Failed to fetch URL: ${msg}`,
      },
    };
  }
}
