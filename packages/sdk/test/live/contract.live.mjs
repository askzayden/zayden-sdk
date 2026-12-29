// Contract test against the live API (api.askzayden.xyz, or ZAYDEN_API). Every operation in the spec is sent its
// x-contract sample: a live route must answer 200 in the documented shape, so a renamed path or field fails the build.
// A `soon` route may answer 404; once it answers 200 it must already have the documented shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { conform } from '../lib/conform.mjs';
import { createZayden } from '../../dist/esm/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const spec = JSON.parse(readFileSync(join(ROOT, 'openapi', 'zayden.public.json'), 'utf8'));
const API = (process.env.ZAYDEN_API ?? spec.servers[0].url).replace(/\/+$/, '');
const headers = process.env.ZAYDEN_API_KEY ? { authorization: `Bearer ${process.env.ZAYDEN_API_KEY}` } : {};
const get = async (url, init = {}) => { for (let i = 0; ; i++) { const r = await fetch(url, { ...init, headers: { ...headers, ...init.headers }, signal: AbortSignal.timeout(60_000) }); if (![429, 502, 503].includes(r.status) || i >= 3) return r; await new Promise((s) => setTimeout(s, Math.min(30, Number(r.headers.get('retry-after')) || 8) * 1000)); } };

let recentId = null;
const down = [];
const recent = async () => (recentId ??= (await (await get(`${API}/v1/record?limit=1`)).json()).recent?.[0]?.id ?? null);

for (const [path, methods] of Object.entries(spec.paths)) for (const [method, op] of Object.entries(methods)) {
  test(`${method.toUpperCase()} ${path} (${op['x-status']})`, async (t) => {
    const c = op['x-contract']; let url = API + path;
    const fill = async (v) => (v === '$recent' ? await recent() : v);
    for (const [k, v] of Object.entries(c.path ?? {})) { const x = await fill(v); if (x == null) return t.skip('no signed verdict in the record yet'); url = url.replace(`{${k}}`, encodeURIComponent(x)); }
    const q = []; for (const [k, v] of Object.entries(c.query ?? {})) { const x = await fill(v); if (x == null) return t.skip('no signed verdict in the record yet'); q.push(`${k}=${encodeURIComponent(x)}`); }
    if (q.length) url += `?${q.join('&')}`;
    const r = await get(url, c.body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c.body) } : {});
    if (op['x-status'] === 'soon' && r.status === 404) return t.diagnostic('still not switched on (404)');
    const text = await r.text();
    if (r.status >= 502 && r.status <= 504) { down.push(path); return t.skip(`the source behind this route could not be read just now (${r.status}); not a contract break`); }
    assert.equal(r.status, 200, `${url} answered ${r.status}: ${text.slice(0, 200)}`);
    const problems = conform(JSON.parse(text), op.responses['200'], spec);
    assert.deepEqual(problems, [], `the live answer no longer has the documented shape:\n${problems.join('\n')}`);
    if (op['x-status'] === 'soon') t.diagnostic('answers 200 now: set x-status to live in the spec');
  });
}

test('errors keep their documented shape and code', async () => {
  const r = await get(`${API}/v1/explain`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: 'hello' }) });
  assert.equal(r.status, 400);
  const j = await r.json();
  assert.deepEqual(conform(j, spec.components.schemas.ErrorBody, spec), []);
  assert.equal(j.error.code, 'bad_input'); assert.ok(spec['x-error-codes'].includes(j.error.code));
});

test('the client end to end: chains, a token profile, a check before signing, a streamed answer', async () => {
  const z = createZayden({ baseUrl: API, apiKey: process.env.ZAYDEN_API_KEY });
  const chains = await z.chains();
  assert.ok(chains.chains.some((c) => c.served && c.head), 'at least one chain with a live head');
  const p = await z.tokenProfile({ chainId: 8453, token: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' }); // activity may be null when its source is down
  assert.equal(p.explain.chain.id, 8453); assert.ok(p.explain.facts.length > 0);
  const pre = await z.checkBeforeSign({ chainId: 8453, to: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', from: '0x0000000000000000000000000000000000000001', data: `0x095ea7b3${'0'.repeat(24)}111111125421ca6dc452d289314280a0f8842a65${'f'.repeat(64)}` });
  assert.ok(pre.high.length + pre.caution.length > 0, 'an unlimited approval is flagged');
  const types = [];
  for await (const ev of z.askStream('What is RouterHouse?')) types.push(ev.type);
  assert.equal(types.at(-1), 'done');
  const bad = await z.explain('hello').catch((e) => e);
  assert.equal(bad.code, 'bad_input'); assert.equal(bad.status, 400);
});

test('at most a quarter of the routes were unreadable', () => { assert.ok(down.length <= Object.keys(spec.paths).length / 4, `unreadable: ${down.join(', ')}`); });
