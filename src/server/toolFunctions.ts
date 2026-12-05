import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  executeToolPayload,
  fetchToolPayload,
  type ExecuteToolResult,
  type FetchToolResult,
} from './toolHandlers';

export const ExecuteToolSchema = z.object({
  code: z.string().min(1, 'Code is required').max(64 * 1024),
  language: z.enum(['javascript', 'js', 'python', 'py', 'math']).optional().default('javascript'),
});

export const FetchToolSchema = z.object({
  url: z.string().min(1, 'URL is required').max(2048),
});

export type ExecuteToolServerInput = z.infer<typeof ExecuteToolSchema>;
export type FetchToolServerInput = z.infer<typeof FetchToolSchema>;

/**
 * TanStack Start server function backing `/api/tools/execute`
 */
export const executeToolServerFn = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => ExecuteToolSchema.parse(input))
  .handler(async ({ data }): Promise<ExecuteToolResult> => {
    return executeToolPayload({
      code: data.code,
      language: data.language,
    });
  });

/**
 * TanStack Start server function backing `/api/tools/fetch`
 */
export const fetchToolServerFn = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => FetchToolSchema.parse(input))
  .handler(async ({ data }): Promise<FetchToolResult> => {
    const res = await fetchToolPayload({ url: data.url });
    return res.body;
  });

export const TANSTACK_TOOL_ROUTES = {
  execute: '/api/tools/execute',
  fetch: '/api/tools/fetch',
} as const;
