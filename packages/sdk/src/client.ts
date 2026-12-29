import { DEFAULT_BASE_URL, OPERATIONS } from './generated.js';
import type {
  Activity, AskAnswer, AskRequest, AttestStatus, ChainsResponse, ExplainRequest, ExplainResult, Fees, Finding, HolderMap,
  Locate, OperationId, Pricing, Proof, RecentResponse, Record as AccuracyRecord, Status, VerdictDetail, WalletRequest,
  CheckPolicy, CheckResult, FeeBreakdown, TokenRead,
} from './generated.js';
import { ZaydenError } from './errors.js';
import { checkInclusion, type InclusionCheck } from './verify.js';

export interface ZaydenOptions {
  /** A Zayden API key (server side only: never ship a key in a web page). Without one, the public limits apply. */
  apiKey?: string;
  /** Default https://api.askzayden.xyz. Point it at your own proxy to call from a browser on your site. */
  baseUrl?: string;
  /** Your own fetch (tests, older runtimes). Default: the global fetch. */
  fetch?: typeof fetch;
  /** Per-call time limit. Default 30 s; streaming calls are not cut off once the answer starts. */
  timeoutMs?: number;
}
export interface CallOptions { signal?: AbortSignal }

export type ExplainInput =
  | string
  | { tx: string; chainId?: number | string }
  | { address: string; chainId: number | string }
  | { token: string; chainId: number | string }
  | ExplainRequest;

export type PreSignInput =
  | { chainId: number | string; to: string; data: string; from?: string; value?: string }
  | { chainId: number | string; request: WalletRequest; origin?: string };

export interface PreSignCheck {
  /** pass, fail or not_checked against the policy. Treat not_checked as "do not sign on this answer". A pass covers these checks only. */
  verdict: CheckResult['result'];
  /** Which policy rules were broken (fail) or could not be judged (not_checked). */
  reasons: CheckResult['reasons'];
  /** What the transaction costs, row by row, with what could not be read. null when not read. */
  fees: FeeBreakdown | null;
  /** The whole answer of POST /v1/check. */
  check: CheckResult;
  /** The plain-words card (the same shape explain() returns). */
  result: ExplainResult;
  level: ExplainResult['level'];
  /** Findings at level high: show these first and stop the person before the wallet prompt. */
  high: Finding[];
  caution: Finding[];
  /** False when a check could not run: say so, never show this as "no known risks". */
  complete: boolean;
}

export interface TokenProfile {
  chainId: number;
  address: string;
  symbol: string | null;
  decimals: number | null;
  explain: ExplainResult;
  /** The last hour of transfers. null when it could not be read. */
  activity: Activity | null;
  /** The token read: price with its source, powers, sell test, fees, risks. null when it could not be read. */
  token: TokenRead | null;
}

export type AskEvent =
  | { type: 'meta'; data: { state?: string; sources?: { n: number; title: string; section?: string | null; url: string }[]; [k: string]: unknown } }
  | { type: 'status'; data: { state?: string; coldStartEstimateSec?: number | null; [k: string]: unknown } }
  | { type: 'delta'; text: string }
  | { type: 'done'; answer: AskAnswer };

export interface VerdictCheck {
  id: string;
  signed: boolean;
  /** True when the anchors are on a test network. Say so wherever you show the result. */
  testnet: boolean | null;
  detail: VerdictDetail;
  inclusion: InclusionCheck;
  /** Who answered the on-chain question: your RPC ('chain'), the Zayden API ('api') or nobody yet ('none'). */
  checkedBy: 'chain' | 'api' | 'none';
  included: boolean | null;
}

type Query = { [k: string]: string | number | boolean | undefined | null };
interface Req { path?: { [k: string]: string }; query?: Query; body?: unknown; signal?: AbortSignal; stream?: boolean }

const enc = encodeURIComponent;

export function createZayden(options: ZaydenOptions = {}) {
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 30_000;
  const doFetch: typeof fetch = (...a) => (options.fetch ?? globalThis.fetch)(...a);

  async function send(id: OperationId, r: Req = {}): Promise<Response> {
    const op = OPERATIONS[id];
    let path: string = op.path;
    for (const [k, v] of Object.entries(r.path ?? {})) path = path.replace(`{${k}}`, enc(v));
    const qs = Object.entries(r.query ?? {}).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${enc(k)}=${enc(String(v))}`).join('&');
    const headers: { [k: string]: string } = {};
    if (r.body !== undefined) headers['content-type'] = 'application/json';
    if (options.apiKey) headers.authorization = `Bearer ${options.apiKey}`;
    if (r.stream) headers.accept = 'text/event-stream';
    const ac = new AbortController();
    const onAbort = () => ac.abort(r.signal?.reason);
    if (r.signal?.aborted) onAbort(); else r.signal?.addEventListener('abort', onAbort, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ac.abort(); }, timeoutMs);
    let res: Response;
    try {
      res = await doFetch(`${baseUrl}${path}${qs ? `?${qs}` : ''}`, { method: op.method, headers, body: r.body === undefined ? undefined : JSON.stringify(r.body), signal: ac.signal });
    } catch (e) {
      if (timedOut) throw new ZaydenError('timeout', `Zayden did not answer within ${Math.round(timeoutMs / 1000)} seconds.`, { operation: id, cause: e });
      if (r.signal?.aborted) throw new ZaydenError('aborted', 'The call was cancelled.', { operation: id, cause: e });
      throw new ZaydenError('network_error', 'Zayden could not be reached.', { operation: id, cause: e });
    } finally {
      clearTimeout(timer);
      r.signal?.removeEventListener('abort', onAbort);
    }
    if (res.ok) return res;
    let code = 'bad_response'; let message = `Zayden answered ${res.status}.`;
    try {
      const j = (await res.json()) as { error?: { code?: string; message?: string } };
      if (j?.error?.code) code = j.error.code;
      if (j?.error?.message) message = j.error.message;
    } catch { /* not JSON: keep the generic text */ }
    // A proxy in front of the API answers 502-504 with its own page while the API or a chain source is unreachable.
    if (code === 'bad_response' && res.status >= 502 && res.status <= 504) { code = 'source_error'; message = 'Zayden could not be read just now. Try again in a minute.'; }
    const ra = Number(res.headers.get('retry-after'));
    const soon = (op.status as string) === 'soon';
    if (soon && res.status === 404) message = 'This is not switched on yet.';
    const err = new ZaydenError(code, message, { status: res.status, retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : null, operation: id });
    err.soon = soon;
    throw err;
  }

  async function call<T>(id: OperationId, r: Req = {}): Promise<T> {
    const res = await send(id, r);
    try { return (await res.json()) as T; } catch (e) { throw new ZaydenError('bad_response', 'Zayden sent an answer that is not JSON.', { status: res.status, operation: id, cause: e }); }
  }

  function explainBody(input: ExplainInput, chainId?: number | string): ExplainRequest {
    if (typeof input === 'string') return { input: input.trim(), ...(chainId == null ? {} : { chainId }) };
    if ('tx' in input) return { input: input.tx, ...(input.chainId == null ? {} : { chainId: input.chainId }) };
    if ('address' in input) return { input: input.address, chainId: input.chainId };
    if ('token' in input) return { input: input.token, chainId: input.chainId };
    return input;
  }

  const api = {
    baseUrl,

    /** What is switched on right now. */
    status: (o: CallOptions = {}) => call<Status>('getStatus', o),

    /** Chains Zayden reads, each with its live block head. */
    chains: (o: CallOptions = {}) => call<ChainsResponse>('getChains', o),

    /** Which fee paths are on, and where Zayden's own fees go. */
    fees: (o: CallOptions = {}) => call<Fees>('getFees', o),

    pricing: (o: CallOptions = {}) => call<Pricing>('getPricing', o),

    /** A docs answer with numbered sources. */
    ask: (question: string, o: Omit<AskRequest, 'question' | 'stream'> & CallOptions = {}) => {
      const { signal, ...rest } = o;
      return call<AskAnswer>('ask', { body: { question, ...rest }, signal });
    },

    /** The same answer as it is written: `delta` events carry the words, `done` carries the full answer. */
    async *askStream(question: string, o: Omit<AskRequest, 'question' | 'stream'> & CallOptions = {}): AsyncGenerator<AskEvent, void, void> {
      const { signal, ...rest } = o;
      const res = await send('ask', { body: { question, ...rest, stream: true }, signal, stream: true });
      if (!(res.headers.get('content-type') ?? '').includes('text/event-stream') || !res.body) {
        yield { type: 'done', answer: (await res.json()) as AskAnswer };
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true }).replace(/\r\n/g, '\n');
          let cut: number;
          while ((cut = buf.indexOf('\n\n')) >= 0) {
            const ev = parseEvent(buf.slice(0, cut));
            buf = buf.slice(cut + 2);
            if (ev) yield ev;
          }
        }
      } finally {
        reader.releaseLock?.();
      }
    },

    /**
     * What a transaction, an address, a token, call data or a wallet request does, in plain words.
     * `explain('0x<tx hash>')`, `explain({ address, chainId })`, `explain({ token, chainId })`.
     */
    explain: (input: ExplainInput, o: { chainId?: number | string } & CallOptions = {}) =>
      call<ExplainResult>('explain', { body: explainBody(input, o.chainId), signal: o.signal }),

    /**
     * Run the checks on a transaction or a wallet request BEFORE the wallet prompt, against your policy.
     * Nothing is signed or sent. `verdict` is pass, fail or not_checked; a pass covers these checks only.
     */
    async checkBeforeSign(input: PreSignInput, o: { policy?: CheckPolicy } & CallOptions = {}): Promise<PreSignCheck> {
      const check = await call<CheckResult>('check', { body: o.policy ? { ...input, policy: o.policy } : input, signal: o.signal });
      const result = check.card;
      return {
        verdict: check.result, reasons: check.reasons, fees: (check.fees ?? null) as FeeBreakdown | null, check,
        result, level: result.level,
        high: result.findings.filter((f) => f.level === 'high'),
        caution: result.findings.filter((f) => f.level === 'caution'),
        complete: result.checksComplete,
      };
    },

    /** A token read from the chain: price with its source, powers, a $20 sell test, fees and risks. */
    token: (t: { chainId: number | string; token: string }, o: CallOptions = {}) =>
      call<TokenRead>('getToken', { path: { chainId: String(t.chainId), address: t.token }, signal: o.signal }),

    /** A token in one call: the token read, the plain-words checks and the last hour of transfers. */
    async tokenProfile(t: { chainId: number; token: string }, o: CallOptions = {}): Promise<TokenProfile> {
      const [explain, activity, token] = await Promise.all([
        call<ExplainResult>('explain', { body: { input: t.token, chainId: t.chainId }, signal: o.signal }),
        call<Activity>('getActivity', { query: { chainId: t.chainId, address: t.token }, signal: o.signal }).catch(() => null),
        call<TokenRead>('getToken', { path: { chainId: String(t.chainId), address: t.token }, signal: o.signal }).catch(() => null),
      ]);
      const tok = (activity?.token ?? null) as { symbol?: string | null; decimals?: number | null } | null;
      return { chainId: t.chainId, address: t.token.toLowerCase(), symbol: token?.symbol ?? tok?.symbol ?? null, decimals: token?.decimals ?? tok?.decimals ?? null, explain, activity, token };
    },

    /** The holder map of a token. `state` is ok, unavailable (with a reason) or not-token. */
    holders: (t: { chain: string | number; token: string }, o: CallOptions = {}) =>
      call<HolderMap>('getHolders', { path: { chain: String(t.chain), token: t.token }, signal: o.signal }),

    activity: (a: { chainId: number | string; address: string }, o: CallOptions = {}) => call<Activity>('getActivity', { query: a, signal: o.signal }),
    locate: (address: string, o: CallOptions = {}) => call<Locate>('locate', { query: { address }, signal: o.signal }),
    recent: (o: CallOptions = {}) => call<RecentResponse>('getRecent', o),

    /** The public accuracy record: totals, recent verdicts, and misses by name. */
    record: (o: { limit?: number } & CallOptions = {}) => call<AccuracyRecord>('getRecord', { query: { limit: o.limit }, signal: o.signal }),
    verdict: (id: string, o: CallOptions = {}) => call<VerdictDetail>('getVerdict', { path: { id }, signal: o.signal }),
    attestation: (o: CallOptions = {}) => call<AttestStatus>('getAttestation', o),
    proof: (digest: string, o: CallOptions = {}) => call<Proof>('getProof', { query: { digest }, signal: o.signal }),

    /**
     * Check one signed verdict. With `rpcUrl` (an RPC of the anchor chain) the anchor contract is asked directly and the
     * Zayden API is not trusted for the result; without it the API's own reading of the contract is reported.
     */
    async verifyVerdict(id: string, o: { rpcUrl?: string } & CallOptions = {}): Promise<VerdictCheck> {
      const detail = await api.verdict(id, o);
      const anchors = (detail.where.anchors as string | null | undefined) ?? null;
      const inclusion: InclusionCheck = detail.proof
        ? await checkInclusion(detail.proof, { anchors, rpcUrl: o.rpcUrl, fetch: doFetch })
        : { rootMatches: null, onChain: null, note: 'not signed: there is no proof' };
      const checkedBy = inclusion.onChain !== null ? 'chain' : detail.onChain.checked ? 'api' : 'none';
      const included = checkedBy === 'chain' ? inclusion.onChain : checkedBy === 'api' ? detail.onChain.included === true : null;
      return { id, signed: detail.verdict.signed, testnet: (detail.where.testnet as boolean | null | undefined) ?? null, detail, inclusion, checkedBy, included };
    },
  };
  return api;
}

export type Zayden = ReturnType<typeof createZayden>;

function parseEvent(block: string): AskEvent | null {
  let name = 'message'; const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) name = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
  }
  if (!data.length) return null; // comments (": waking up") keep the connection open
  let j: unknown;
  try { j = JSON.parse(data.join('\n')); } catch { return null; }
  if (name === 'delta') return { type: 'delta', text: String((j as { text?: string }).text ?? '') };
  if (name === 'done') return { type: 'done', answer: j as AskAnswer };
  if (name === 'meta' || name === 'status') return { type: name, data: j as { [k: string]: unknown } };
  return null;
}
