// Zayden MCP: the server starts and lists its tools (stdio and HTTP, with the official MCP client), every tool is a read
// with a title, tools call the API the way the API expects, limits hold, and nothing a user typed reaches a log line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { TOOLS, VERSION, makeCtx, runTool, createHttpHandler, Limiter, keyOf, describeCall } from '../src/index.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = JSON.parse(readFileSync(join(HERE, '..', 'package.json'), 'utf8'));
const KEY = 'gai_' + 'ab12'.repeat(12);
const ADDR = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const HASH = '0x' + 'a1'.repeat(32);
const SECRET_WORDS = 'canary-question-7f3a';

function fakeApi(over = {}) {
  const seen = [];
  const f = async (url, init = {}) => {
    const u = new URL(String(url));
    const h = new Headers(init.headers ?? {});
    const body = init.body ? JSON.parse(init.body) : null;
    seen.push({ method: init.method ?? 'GET', path: u.pathname, auth: h.get('authorization'), xff: h.get('x-forwarded-for'), body });
    const json = (b, s = 200, hd = {}) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', ...hd } });
    if (over[u.pathname]) return over[u.pathname](json, body);
    if (u.pathname === '/healthz') return json({ status: 'alive' });
    if (u.pathname === '/v1/ask') return json({ mode: 'answer', answer: 'Zayden Lens explains a wallet request [1].', citations: [{ n: 1, title: 'Zayden Lens', section: null, url: 'https://docs.askzayden.xyz/lens/', product: 'Zayden' }], grounded: true, passages: [{ snippet: 'not passed on' }] });
    if (u.pathname === '/v1/explain') return json({ kind: 'address', chain: { id: 8453, name: 'Base' }, headline: 'A token contract on Base', level: 'none', facts: [] });
    if (u.pathname === '/v1/intel/query') return json({ subject: { kind: 'address', chainId: 8453, value: ADDR }, chain: { id: 8453 }, facts: [{ id: 'f1', key: 'chain.head', value: 1 }] });
    if (u.pathname === '/v1/intel/chains') return json({ asOf: '2026-12-19T00:00:00.000Z', chains: [{ id: 8453, key: 'base', name: 'Base', native: 'ETH', state: 'ok', head: { number: 5 }, lagSeconds: 1, providers: [{ id: 'internal-host' }] }] });
    if (u.pathname === '/v1/status') return json({ state: 'up', lastOkAt: '2026-12-19T00:00:00.000Z', hosted: { active: { model: 'Qwen/Qwen3.6-27B', label: 'DeepInfra', noRetention: true } }, plan: { name: 'x' } });
    return json({ error: { code: 'not_found', message: 'no' } }, 404);
  };
  return { f, seen };
}
const call = async (ctx, name, args) => {
  const r = await runTool(ctx, TOOLS.find((t) => t.name === name), args);
  return { isError: !!r.isError, body: JSON.parse(r.content[0].text) };
};

async function listen(handler) {
  const s = http.createServer(handler);
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { s, url: `http://127.0.0.1:${s.address().port}` };
}

test('every tool is a read with a title, a description and a name a directory accepts', () => {
  assert.deepEqual(TOOLS.map((t) => t.name), ['zayden_ask', 'zayden_explain', 'zayden_token_profile', 'zayden_check_before_sign', 'zayden_read_chain', 'zayden_chains', 'zayden_status']);
  for (const t of TOOLS) {
    assert.match(t.name, /^[a-z0-9_]{1,64}$/);
    assert.ok(t.title.length >= 5 && t.title.length <= 60, t.name);
    assert.ok(t.description.length >= 40, t.name);
    assert.equal(t.annotations.readOnlyHint, true, t.name);
    assert.equal(t.annotations.destructiveHint, false, t.name);
    assert.doesNotMatch(t.title + t.description, /Gully (AI|ID|Pay|Chain|RPC|Lens|Studio)|gullychain|485590|testnet/i, `${t.name}: retired name or testnet`);
    assert.doesNotMatch(t.description, /\b(safe to sign|guarantee|best price|cheapest)\b/i, t.name);
  }
});

test('tools call the API the documented way and pass on only the documented fields', async () => {
  const { f, seen } = fakeApi();
  const ctx = makeCtx({ apiBase: 'http://api.test', fetch: f, apiKey: KEY, forwardIp: '203.0.113.9' });
  const ask = await call(ctx, 'zayden_ask', { question: 'What is Zayden Lens?' });
  assert.equal(ask.isError, false);
  assert.equal(ask.body.data.sources[0].url, 'https://docs.askzayden.xyz/lens/');
  assert.equal(ask.body.data.passages, undefined);
  assert.deepEqual(seen[0], { method: 'POST', path: '/v1/ask', auth: `Bearer ${KEY}`, xff: '203.0.113.9', body: { question: 'What is Zayden Lens?' } });

  await call(ctx, 'zayden_explain', { input: ADDR, chainId: 8453 });
  assert.deepEqual(seen[1].body, { input: ADDR, chainId: 8453 });
  await call(ctx, 'zayden_explain', { input: HASH });
  assert.deepEqual(seen[2].body, { input: HASH });
  await call(ctx, 'zayden_explain', { input: '0xa9059cbb' + '00'.repeat(64), to: ADDR, chainId: 8453 });
  assert.deepEqual(Object.keys(seen[3].body).sort(), ['chainId', 'data', 'to']);

  await call(ctx, 'zayden_read_chain', { chainId: 8453, subject: ADDR });
  assert.deepEqual(seen[4].body, { chainId: 8453, subject: ADDR });
  const chains = await call(ctx, 'zayden_chains', {});
  assert.deepEqual(chains.body.data.chains, [{ chainId: 8453, key: 'base', name: 'Base', native: 'ETH', state: 'ok', latestBlock: 5, lagSeconds: 1 }]);
  const st = await call(ctx, 'zayden_status', {});
  assert.deepEqual(st.body.data, { state: 'up', lastOkAt: '2026-12-19T00:00:00.000Z', model: 'Qwen/Qwen3.6-27B', modelProvider: 'DeepInfra', providerKeepsNoData: true });
  for (const r of [ask, chains, st]) assert.doesNotMatch(JSON.stringify(r.body), new RegExp(KEY));
});

test('limits and switched-off features come back as plain structured errors, never as a guess', async () => {
  const { f } = fakeApi({
    '/v1/ask': (json) => json({ error: { code: 'rate_limited', message: 'Too many questions. Try again in a minute.' } }, 429, { 'retry-after': '42' }),
    '/v1/intel/query': (json) => json({ error: { code: 'daily_limit', message: 'Zayden has reached today\'s limit for chain questions.' } }, 429),
    '/v1/explain': (json) => json({ error: { code: 'not_switched_on', message: 'Explain is not switched on yet.' } }, 404),
    '/v1/status': () => new Response('<html>upstream secret-token-123</html>', { status: 500 }),
  });
  const ctx = makeCtx({ apiBase: 'http://api.test', fetch: f });
  const a = await call(ctx, 'zayden_ask', { question: 'hi there' });
  assert.equal(a.isError, true); assert.equal(a.body.error.code, 'rate_limited'); assert.equal(a.body.error.retryAfterSeconds, 42);
  assert.equal((await call(ctx, 'zayden_read_chain', { chainId: 8453, subject: ADDR })).body.error.code, 'daily_limit');
  assert.equal((await call(ctx, 'zayden_explain', { input: ADDR, chainId: 8453 })).body.error.code, 'not_available');
  const s = await call(ctx, 'zayden_status', {});
  assert.equal(s.body.error.code, 'upstream_error');
  assert.doesNotMatch(JSON.stringify(s.body), /secret-token-123/);
});

test('HTTP: the official client connects, lists the tools with read-only annotations and calls one', async () => {
  const { f, seen } = fakeApi();
  const lines = [];
  const { s, url } = await listen(createHttpHandler({ apiBase: 'http://api.test', fetch: f, trustRealIp: true, forwardIp: true, log: (l) => lines.push(l) }));
  try {
    const client = new Client({ name: 'test', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${url}/mcp`), { requestInit: { headers: { 'x-real-ip': '198.51.100.7', authorization: `Bearer ${KEY}` } } }));
    assert.equal(client.getServerVersion().name, 'zayden');
    assert.equal(client.getServerVersion().version, VERSION);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name), TOOLS.map((t) => t.name));
    for (const t of tools) {
      assert.ok(t.title, `${t.name} has a title`);
      assert.equal(t.annotations.readOnlyHint, true);
      assert.equal(t.annotations.destructiveHint, false);
      assert.equal(t.inputSchema.type, 'object');
    }
    const r = await client.callTool({ name: 'zayden_ask', arguments: { question: `What is ${SECRET_WORDS}?` } });
    assert.equal(JSON.parse(r.content[0].text).ok, true);
    const bad = await client.callTool({ name: 'zayden_explain', arguments: { input: 'not-hex' } });
    assert.equal(bad.isError, true);
    await client.close();
    const askCall = seen.find((x) => x.path === '/v1/ask');
    assert.equal(askCall.xff, '198.51.100.7', 'the caller address reaches the API, so the API\'s own per-address limits and daily budget apply');
    assert.equal(askCall.auth, `Bearer ${KEY}`, 'the caller\'s key reaches the API for that request');
    const all = lines.join('\n');
    assert.ok(lines.some((l) => JSON.parse(l).tool === 'zayden_ask' && JSON.parse(l).method === 'tools/call'));
    assert.doesNotMatch(all, new RegExp(SECRET_WORDS), 'no question text in logs');
    assert.doesNotMatch(all, /198\.51\.100\.7/, 'no address in logs');
    assert.doesNotMatch(all, new RegExp(KEY), 'no key in logs');
    for (const l of lines) assert.deepEqual(Object.keys(JSON.parse(l)).sort(), ['key', 'method', 'ms', 'status', 't', 'tool']);
  } finally { s.close(); }
});

test('HTTP: health, server card, 404, 405, CORS, size cap, parse error, challenge file', async () => {
  const { f } = fakeApi();
  const { s, url } = await listen(createHttpHandler({ apiBase: 'http://api.test', fetch: f, log: () => {}, challenge: 'tok_ABCdef12345' }));
  try {
    const h = await (await fetch(`${url}/healthz`)).json();
    assert.deepEqual(h, { ok: true, service: 'zayden-mcp', version: VERSION, tools: 7, api: 'up' });
    const card = await (await fetch(`${url}/`)).json();
    assert.equal(card.endpoint, '/mcp'); assert.equal(card.auth, 'none'); assert.equal(card.privacy, 'https://askzayden.xyz/privacy');
    assert.equal((await fetch(`${url}/elsewhere`)).status, 404);
    const get = await fetch(`${url}/mcp`);
    assert.equal(get.status, 405); assert.match(get.headers.get('allow'), /POST/);
    const opt = await fetch(`${url}/mcp`, { method: 'OPTIONS', headers: { origin: 'https://example.com' } });
    assert.equal(opt.status, 204); assert.equal(opt.headers.get('access-control-allow-origin'), '*');
    const big = await fetch(`${url}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ x: 'a'.repeat(70_000) }) });
    assert.equal(big.status, 413);
    const bad = await fetch(`${url}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
    assert.equal(bad.status, 400);
    const ch = await fetch(`${url}/.well-known/openai-apps-challenge`);
    assert.equal(ch.status, 200); assert.equal(await ch.text(), 'tok_ABCdef12345'); assert.match(ch.headers.get('content-type'), /^text\/plain/);
  } finally { s.close(); }
  const { s: s2, url: url2 } = await listen(createHttpHandler({ apiBase: 'http://api.test', fetch: f, log: () => {} }));
  try { assert.equal((await fetch(`${url2}/.well-known/openai-apps-challenge`)).status, 404); } finally { s2.close(); }
});

test('HTTP: per-address and per-key limits answer 429 with retry-after; a made-up key shape is ignored', async () => {
  const { f, seen } = fakeApi();
  const { s, url } = await listen(createHttpHandler({ apiBase: 'http://api.test', fetch: f, trustRealIp: true, log: () => {}, limit: { rps: 0.001, burst: 3 }, keyLimit: { rps: 0.001, burst: 2 } }));
  const post = (ip, key) => fetch(`${url}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-real-ip': ip, ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
  try {
    for (let i = 0; i < 3; i++) assert.equal((await post('192.0.2.1')).status, 200);
    const r = await post('192.0.2.1');
    assert.equal(r.status, 429); assert.ok(Number(r.headers.get('retry-after')) >= 1);
    assert.equal((await post('192.0.2.2')).status, 200, 'another address has its own budget');
    // the same key from different addresses: the key budget (2) holds
    assert.equal((await post('192.0.2.10', KEY)).status, 200);
    assert.equal((await post('192.0.2.11', KEY)).status, 200);
    assert.equal((await post('192.0.2.12', KEY)).status, 429);
    // x-real-ip that is not an address is not trusted as one
    assert.equal((await post('not an ip; drop table')).status, 200);
  } finally { s.close(); }
  assert.equal(keyOf({ headers: { authorization: 'Bearer sk-something-else' } }), undefined);
  assert.equal(keyOf({ headers: { 'x-api-key': KEY } }), KEY);
  assert.equal(seen.filter((x) => x.path.startsWith('/v1/')).length, 0, 'tools/list calls no API');
});

test('the limiter forgets everything at the day change and never keeps the address itself', () => {
  let t = Date.UTC(2026, 11, 19, 23, 59, 59);
  const l = new Limiter(0.001, 1, () => t);
  assert.equal(l.take('203.0.113.5').ok, true);
  assert.equal(l.take('203.0.113.5').ok, false);
  assert.ok(![...l.b.keys()].some((k) => k.includes('203.0.113.5')));
  t += 2000;
  assert.equal(l.take('203.0.113.5').ok, true, 'new day, new salt, empty table');
});

test('log description: method and our tool names only', () => {
  assert.deepEqual(describeCall({ method: 'tools/call', params: { name: 'zayden_ask', arguments: { question: SECRET_WORDS } } }), { method: 'tools/call', tool: 'zayden_ask' });
  assert.deepEqual(describeCall({ method: 'tools/call', params: { name: SECRET_WORDS } }), { method: 'tools/call', tool: null });
  assert.deepEqual(describeCall({ method: `x ${SECRET_WORDS}` }), { method: 'other', tool: null });
  assert.deepEqual(describeCall([{ method: 'tools/list' }]), { method: 'batch', tool: null });
});

test('stdio: the published entry point starts and lists its tools', async () => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  const transport = new StdioClientTransport({ command: process.execPath, args: [join(HERE, '..', PKG.bin['zayden-mcp'])], env: { ...process.env, ZAYDEN_API_URL: 'http://127.0.0.1:9' }, stderr: 'pipe' });
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name), TOOLS.map((t) => t.name));
  // the API is not reachable here: the tool says so in a structured error, it does not crash the server
  const r = await client.callTool({ name: 'zayden_status', arguments: {} });
  assert.equal(r.isError, true);
  assert.equal(JSON.parse(r.content[0].text).error.code, 'upstream_error');
  await client.close();
});

test('token profile and check_before_sign: the documented calls, and "not_checked" is passed on as it is', async () => {
  const { f, seen } = fakeApi({
    [`/v1/token/56/${ADDR}`]: (json) => json({ kind: 'token', symbol: 'GOOD', price: { usdText: 'unpriced', unpriced: true }, sellTest: { state: 'could_not_sell' }, notChecked: ['Unlocks and vesting schedules.'] }),
    '/v1/check': (json, body) => (body.to ? json({ result: 'not_checked', text: 'Some checks could not run, so there is no pass.', reasons: [{ id: 'incomplete' }], fees: null }) : json({ result: 'fail', reasons: [{ id: 'raw-hash-sign' }] })),
  });
  const ctx = makeCtx({ apiBase: 'http://api.test', fetch: f });
  const p = await call(ctx, 'zayden_token_profile', { chainId: 56, token: ADDR });
  assert.equal(p.isError, false);
  assert.deepEqual([seen[0].method, seen[0].path], ['GET', `/v1/token/56/${ADDR}`]);
  assert.equal(p.body.data.sellTest.state, 'could_not_sell');
  assert.match(p.body.notes[0], /treat those as unknown, not as fine/);
  const c = await call(ctx, 'zayden_check_before_sign', { chainId: 56, from: ADDR, to: ADDR, data: '0xa9059cbb', policy: { maxFeeUsd: 2 } });
  assert.deepEqual(seen[1].body, { chainId: 56, from: ADDR, to: ADDR, data: '0xa9059cbb', policy: { maxFeeUsd: 2 } });
  assert.equal(c.body.data.result, 'not_checked');
  assert.match(c.body.notes[0], /Do not sign on this answer/);
  const s = await call(ctx, 'zayden_check_before_sign', { chainId: 56, request: { method: 'eth_sign', params: [ADDR, HASH] }, origin: 'https://app.example' });
  assert.deepEqual(seen[2].body, { chainId: 56, request: { method: 'eth_sign', params: [ADDR, HASH] }, origin: 'https://app.example' });
  assert.equal(s.body.data.result, 'fail');
  assert.equal((await call(ctx, 'zayden_check_before_sign', { chainId: 56 })).body.error.code, 'bad_input');
  const { f: odd } = fakeApi({ '/v1/check': (json) => json({ result: 'looks fine' }) });
  assert.equal((await call(makeCtx({ apiBase: 'http://api.test', fetch: odd }), 'zayden_check_before_sign', { chainId: 56, to: ADDR })).body.error.code, 'upstream_error');
});
