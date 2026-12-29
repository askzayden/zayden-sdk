// A tiny pass-through for YOUR server, so pages on your own site can use Zayden with your API key kept on the server.
// It forwards only the public read routes of the spec, adds the key, and never forwards cookies.
//   Next.js:  export const { GET, POST } = (() => { const h = createProxyHandler({ apiKey: process.env.ZAYDEN_API_KEY, prefix: '/api/zayden' }); return { GET: h, POST: h }; })();
import { DEFAULT_BASE_URL, OPERATIONS } from './generated.js';

export interface ProxyOptions {
  apiKey?: string;
  /** The path your route is mounted at, e.g. "/api/zayden". It is cut off before forwarding. */
  prefix?: string;
  baseUrl?: string;
  fetch?: typeof fetch;
}

const ALLOWED = Object.values(OPERATIONS).map((o) => ({ method: o.method as string, re: new RegExp(`^${o.path.replace(/\{[^}]+\}/g, '[^/]+')}$`) }));

export function createProxyHandler(o: ProxyOptions = {}) {
  const base = (o.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  const prefix = (o.prefix ?? '').replace(/\/+$/, '');
  return async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const path = prefix && url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : url.pathname;
    if (!ALLOWED.some((a) => a.method === req.method && a.re.test(path))) {
      return new Response(JSON.stringify({ error: { code: 'not_found', message: 'Not a Zayden route this proxy forwards.' } }), { status: 404, headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    const headers: { [k: string]: string } = {};
    const ct = req.headers.get('content-type'); if (ct) headers['content-type'] = ct;
    const accept = req.headers.get('accept'); if (accept) headers.accept = accept;
    if (o.apiKey) headers.authorization = `Bearer ${o.apiKey}`;
    const up = await (o.fetch ?? fetch)(`${base}${path}${url.search}`, { method: req.method, headers, body: req.method === 'POST' ? await req.text() : undefined });
    const out: { [k: string]: string } = { 'content-type': up.headers.get('content-type') ?? 'application/json; charset=utf-8', 'cache-control': up.headers.get('cache-control') ?? 'no-store' };
    const ra = up.headers.get('retry-after'); if (ra) out['retry-after'] = ra;
    return new Response(up.body, { status: up.status, headers: out });
  };
}
