// Type declarations for @askzayden/mcp. The package is plain JavaScript; this file describes what src/index.js exports.
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ZodType } from 'zod';

/** The MCP server name: "zayden". */
export const NAME: 'zayden';
/** The version of this package. */
export const VERSION: string;
/** The public Zayden API: https://api.askzayden.xyz */
export const DEFAULT_API: string;

export interface ZaydenMcpOptions {
  /** Zayden API base. Default DEFAULT_API. */
  apiBase?: string;
  /** The caller's own Zayden key, passed on as Authorization. Without it the free limits per network address apply. */
  apiKey?: string;
  /** The caller's network address, passed on as X-Forwarded-For (hosted server, API on the same machine). */
  forwardIp?: string;
  fetch?: typeof fetch;
  /** Default 60000. */
  timeoutMs?: number;
}

/** Where the API is and how to call it for one request. */
export interface ZaydenCtx {
  base: string;
  get(path: string): Promise<Record<string, unknown>>;
  post(path: string, body: unknown): Promise<Record<string, unknown>>;
}

export type ZaydenErrorCode =
  | 'timeout' | 'upstream_error' | 'too_large' | 'daily_limit' | 'rate_limited' | 'not_available' | 'not_found'
  | 'bad_input' | 'unauthorized' | (string & {});

/** A structured, user-safe error. Never carries keys, headers or raw upstream bodies. */
export class ZaydenError extends Error {
  constructor(code: ZaydenErrorCode, message: string, extra?: Record<string, unknown>);
  code: ZaydenErrorCode;
  extra: Record<string, unknown>;
}

export interface ZaydenToolAnswer { source: string; notes?: string[]; data: unknown }

export interface ZaydenTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, ZodType>;
  annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; openWorldHint?: boolean; [k: string]: unknown };
  run(ctx: ZaydenCtx, args: any): Promise<ZaydenToolAnswer>;
}

/** What a tool call returns over MCP. Errors come back as `isError` results, never as a throw. */
export interface ZaydenToolResult { isError?: true; content: { type: 'text'; text: string }[] }

/** Every tool is a read: nothing signs, sends or moves funds. */
export const TOOLS: ZaydenTool[];
export function makeCtx(options?: ZaydenMcpOptions): ZaydenCtx;
export function runTool(ctx: ZaydenCtx, tool: ZaydenTool, args?: unknown): Promise<ZaydenToolResult>;

/** A Zayden MCP server: connect it to a transport from @modelcontextprotocol/sdk. */
export function createZaydenMcp(options?: ZaydenMcpOptions): McpServer;

export interface RateLimit { rps: number; burst: number }

/** A token bucket per caller. Callers are kept only as a keyed hash whose salt changes daily. */
export class Limiter {
  constructor(rps: number, burst: number, now?: () => number);
  take(id: string): { ok: boolean; retryAfter: number };
}

export interface ZaydenHttpOptions {
  apiBase?: string;
  fetch?: typeof fetch;
  /** Read the caller's address from X-Real-IP (only behind your own proxy). */
  trustRealIp?: boolean;
  /** Pass the caller's address on to the API as X-Forwarded-For. */
  forwardIp?: boolean;
  /** Per address. Default 5 a second, burst 30. */
  limit?: RateLimit;
  /** Per key. Default 10 a second, burst 60. */
  keyLimit?: RateLimit;
  challenge?: string;
  log?: (line: string) => void;
  now?: () => number;
}

/** The caller's own Zayden key from Authorization or X-API-Key, when it has the documented shape. */
export function keyOf(req: IncomingMessage): string | undefined;
/** What may be logged about a JSON-RPC body: the method, and the tool name when it is one of ours. Never arguments. */
export function describeCall(body: unknown): { method: string; tool: string | null };
/** A Node request handler for the stateless Streamable HTTP server: POST /mcp. */
export function createHttpHandler(options?: ZaydenHttpOptions): (req: IncomingMessage, res: ServerResponse) => Promise<void>;
/** Starts the HTTP server. Default 127.0.0.1:3334. */
export function serveHttp(options?: ZaydenHttpOptions & { port?: number; host?: string }): Server;
