import type { ZaydenErrorCode } from './generated.js';

/** Codes the client itself raises, next to the ones the API answers with. */
export type ClientErrorCode = 'network_error' | 'timeout' | 'bad_response' | 'aborted';
export type ErrorCode = ZaydenErrorCode | ClientErrorCode | (string & {});

/** Every failure of a Zayden call. `code` is stable: switch on it, show `message` to people. */
export class ZaydenError extends Error {
  readonly code: ErrorCode;
  /** HTTP status, or 0 when the request never got an answer. */
  readonly status: number;
  /** Seconds to wait before trying again, when the API says so (rate_limited, daily_limit, busy). */
  readonly retryAfterSec: number | null;
  /** The operation that failed, for logs. */
  readonly operation: string;
  constructor(code: ErrorCode, message: string, o: { status?: number; retryAfterSec?: number | null; operation?: string; cause?: unknown } = {}) {
    super(message, o.cause === undefined ? undefined : { cause: o.cause });
    this.name = 'ZaydenError';
    this.code = code;
    this.status = o.status ?? 0;
    this.retryAfterSec = o.retryAfterSec ?? null;
    this.operation = o.operation ?? '';
  }
  /** True when the feature exists but is not switched on yet (shown as "Soon"). */
  get notOpenYet(): boolean { return this.code === 'not_switched_on' || (this.status === 404 && this.code === 'not_found' && this.soon); }
  /** @internal set by the client for operations the spec marks `soon`. */
  soon = false;
  get retryable(): boolean { return ['rate_limited', 'busy', 'source_error', 'network_error', 'timeout'].includes(this.code); }
}

export const isZaydenError = (e: unknown): e is ZaydenError => e instanceof ZaydenError || (typeof e === 'object' && e !== null && (e as { name?: string }).name === 'ZaydenError');
