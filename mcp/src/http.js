// The hosted Zayden MCP server (Streamable HTTP, stateless): POST /mcp. A fresh server per request, nothing kept
// between calls: no session, no cookie, no store.
//
// Limits. Tool calls meet the Zayden API's own limits and its daily model budget: the hosted server passes the caller's
// network address to the API on the same machine (X-Forwarded-For), or the caller's own key (Authorization: Bearer /
// X-API-Key), so a caller gets exactly the budget they would get from api.askzayden.xyz. On top of that, /mcp itself is
// limited per address and per key, which stops floods of protocol calls.
//
// Privacy. No address, key, question, input or answer is stored or logged. The limiters key on
// HMAC(random salt that changes daily, address or key). The log line for a request carries the time, the JSON-RPC
// method, the tool name, the HTTP status and the duration: nothing a user typed.
import http from 'node:http';
import { createHmac, randomBytes } from 'node:crypto';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createZaydenMcp, NAME } from './server.js';
import { TOOLS, VERSION, DEFAULT_API } from './tools.js';

const MAX_BODY = 64_000;
const TOOL_NAMES = new Set(TOOLS.map((t) => t.name));

export class Limiter {
  constructor(rps, burst, now = () => Date.now()) {
    this.rps = rps; this.burst = burst; this.now = now;
    this.salt = randomBytes(32); this.day = this.#today(); this.b = new Map();
  }
  #today() { return new Date(this.now()).toISOString().slice(0, 10); }
  take(id) {
    const d = this.#today();
    if (d !== this.day) { this.day = d; this.salt = randomBytes(32); this.b.clear(); }
    const k = createHmac('sha256', this.salt).update(id).digest('base64url').slice(0, 22);
    const t = this.now() / 1000;
    const s = this.b.get(k) ?? { n: this.burst, at: t };
    s.n = Math.min(this.burst, s.n + (t - s.at) * this.rps); s.at = t;
    if (this.b.size > 50_000) this.b.clear();
    if (s.n < 1) { this.b.set(k, s); return { ok: false, retryAfter: Math.max(1, Math.ceil((1 - s.n) / this.rps)) }; }
    s.n -= 1; this.b.set(k, s);
    return { ok: true, retryAfter: 0 };
  }
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, x-api-key, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'mcp-session-id, mcp-protocol-version, retry-after',
  'access-control-max-age': '600',
};

/** The caller's own Zayden key, when one is sent. Only the documented shape is passed on; anything else is ignored. */
export function keyOf(req) {
  const a = req.headers.authorization;
  let k = typeof a === 'string' && /^Bearer\s+\S+$/i.test(a) ? a.replace(/^Bearer\s+/i, '').trim() : undefined;
  if (!k && typeof req.headers['x-api-key'] === 'string') k = req.headers['x-api-key'].trim();
  return k && /^gai_[0-9a-f]{48}$/.test(k) ? k : undefined;
}

const IP = /^[0-9a-fA-F:.]{3,45}$/;

/** What may be logged about a JSON-RPC body: the method, and the tool name when it is one of ours. Never arguments. */
export function describeCall(body) {
  const one = Array.isArray(body) ? body[0] : body;
  const method = one && typeof one.method === 'string' && /^[a-z/_]{1,40}$/.test(one.method) ? one.method : 'other';
  const name = method === 'tools/call' && one.params && typeof one.params.name === 'string' && TOOL_NAMES.has(one.params.name) ? one.params.name : null;
  return { method: Array.isArray(body) ? 'batch' : method, tool: name };
}

/**
 * @param {{ apiBase?: string, fetch?: typeof fetch, trustRealIp?: boolean, forwardIp?: boolean, limit?: { rps: number, burst: number },
 *   keyLimit?: { rps: number, burst: number }, challenge?: string, log?: (line: string) => void, now?: () => number }} [o]
 */
export function createHttpHandler(o = {}) {
  const now = o.now ?? (() => Date.now());
  const perIp = new Limiter(o.limit?.rps ?? 5, o.limit?.burst ?? 30, now);
  const perKey = new Limiter(o.keyLimit?.rps ?? 10, o.keyLimit?.burst ?? 60, now);
  const log = o.log ?? ((line) => console.log(line));
  const fetchImpl = o.fetch ?? fetch;
  const apiBase = String(o.apiBase ?? DEFAULT_API).replace(/\/+$/, '');
  const info = {
    name: NAME, title: 'Zayden', version: VERSION, transport: 'streamable-http', endpoint: '/mcp', stateless: true, auth: 'none',
    tools: TOOLS.map((t) => t.name), docs: 'https://docs.askzayden.xyz/mcp/', privacy: 'https://askzayden.xyz/privacy',
    note: 'Read-only: docs answers with sources, plain-words explanations and onchain reads. Nothing is signed or sent. Free use is limited per minute and per day.',
  };
  let api = { at: 0, up: null };
  async function apiUp() {
    if (now() - api.at < 30_000 && api.up !== null) return api.up;
    let up = false;
    try { const r = await fetchImpl(`${apiBase}/healthz`, { signal: AbortSignal.timeout(4000) }); up = r.ok; } catch { up = false; }
    api = { at: now(), up };
    return up;
  }

  return async (req, res) => {
    const started = now();
    const send = (code, body, extra = {}) => {
      if (res.headersSent) return void res.end();
      const text = typeof body === 'string';
      res.writeHead(code, { 'content-type': text ? 'text/plain; charset=utf-8' : 'application/json', 'cache-control': 'no-store', ...CORS, ...extra }).end(text ? body : JSON.stringify(body));
    };
    const rpcErr = (message) => ({ jsonrpc: '2.0', error: { code: -32000, message }, id: null });
    const url = new URL(req.url ?? '/', 'http://x');
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return void res.end(); }
    if (url.pathname === '/healthz') return send(200, { ok: true, service: 'zayden-mcp', version: VERSION, tools: TOOLS.length, api: (await apiUp()) ? 'up' : 'down' });
    if (url.pathname === '/' || url.pathname === '/.well-known/mcp.json') return send(200, info);
    // Domain check for the ChatGPT directory: the token the dashboard shows, as plain text. Not a secret; unset = 404.
    if (url.pathname === '/.well-known/openai-apps-challenge' && o.challenge && /^[A-Za-z0-9._~-]{8,200}$/.test(o.challenge)) return send(200, o.challenge);
    if (url.pathname !== '/mcp') return send(404, { error: 'not found', mcp: 'https://mcp.askzayden.xyz/mcp', docs: info.docs });
    if (req.method !== 'POST') return send(405, rpcErr('Method not allowed: POST JSON-RPC to /mcp (stateless server, no streams).'), { allow: 'POST, OPTIONS' });

    const xr = req.headers['x-real-ip'];
    const raw = o.trustRealIp && typeof xr === 'string' && xr.trim() ? xr.trim() : req.socket.remoteAddress ?? '';
    const addr = IP.test(raw) ? raw : 'unknown';
    const apiKey = keyOf(req);
    const done = (status, call) => log(JSON.stringify({ t: new Date(now()).toISOString(), method: call?.method ?? null, tool: call?.tool ?? null, status, ms: now() - started, key: apiKey ? 'yes' : 'no' }));

    const l1 = perIp.take(addr);
    const l2 = l1.ok && apiKey ? perKey.take(apiKey) : { ok: true, retryAfter: 0 };
    if (!l1.ok || !l2.ok) {
      done(429, null);
      return send(429, rpcErr(`Too many requests to the Zayden MCP server from this ${l1.ok ? 'key' : 'address'}.`), { 'retry-after': String(Math.max(l1.retryAfter, l2.retryAfter)) });
    }

    let size = 0; const chunks = [];
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) { done(413, null); return send(413, rpcErr('Request too large.')); }
      chunks.push(c);
    }
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {
      done(400, null);
      return send(400, { jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' }, id: null });
    }
    const call = describeCall(body);
    const server = createZaydenMcp({ apiBase, fetch: fetchImpl, ...(apiKey ? { apiKey } : {}), ...(o.forwardIp && addr !== 'unknown' ? { forwardIp: addr } : {}) });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
    res.setHeader('cache-control', 'no-store');
    res.on('close', () => { void transport.close(); void server.close(); });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
      done(res.statusCode, call);
    } catch {
      done(500, call);
      send(500, { jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null });
    }
  };
}

export function serveHttp(o = {}) {
  const s = http.createServer(createHttpHandler(o));
  s.keepAliveTimeout = 10_000;
  s.requestTimeout = 90_000;
  s.listen(o.port ?? 3334, o.host ?? '127.0.0.1', () => console.error(`zayden-mcp ${VERSION}: streamable HTTP on http://${o.host ?? '127.0.0.1'}:${o.port ?? 3334}/mcp`));
  return s;
}
