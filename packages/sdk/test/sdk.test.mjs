import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { conform } from './lib/conform.mjs';
import * as sdk from '../dist/esm/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(readFileSync(join(ROOT, 'openapi', 'zayden.public.json'), 'utf8'));
const fixture = JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', 'explain-usdc-base.json'), 'utf8'));
const tokenFx = JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', 'token-usdc-base.json'), 'utf8'));
const checkFx = JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', 'check-unlimited-approval.json'), 'utf8'));
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const fake = (fn) => { const calls = []; const f = async (url, init = {}) => { calls.push({ url: String(url), ...init }); return fn(String(url), init); }; return { f, calls }; };

test('generated.ts is in step with the spec; every operation names its status and a contract sample', () => {
  execFileSync(process.execPath, [join(ROOT, 'scripts', 'gen.mjs'), '--check']);
  for (const [p, ms] of Object.entries(spec.paths)) for (const [m, op] of Object.entries(ms)) {
    assert.ok(['live', 'soon'].includes(op['x-status']), `${m} ${p} x-status`);
    assert.ok(op['x-contract'], `${m} ${p} x-contract`);
    assert.deepEqual(sdk.OPERATIONS[op.operationId], { method: m.toUpperCase(), path: p, status: op['x-status'] });
  }
});

test('keccak-256: known vectors', () => {
  const hex = (s) => Buffer.from(sdk.keccak256(new TextEncoder().encode(s))).toString('hex');
  assert.equal(hex(''), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.equal(hex('abc'), '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  assert.equal(hex('transfer(address,uint256)').slice(0, 8), 'a9059cbb');
  assert.equal(sdk.inclusionCalldata(3, `0x${'11'.repeat(32)}`, [`0x${'22'.repeat(32)}`]).length, 10 + 64 * 5);
});

test('a real signed answer: the digest recomputed here equals the signed one; a changed field does not', () => {
  const a = fixture.verdict.attestation;
  const ok = sdk.checkAttestation(a);
  assert.equal(ok.digestMatches, true);
  assert.equal(ok.signatureChecked, false);
  const bad = sdk.checkAttestation({ ...a, message: { ...a.message, issuedAt: a.message.issuedAt + 1 } });
  assert.equal(bad.digestMatches, false);
  assert.equal(sdk.checkAttestation(a, { answer: 'something else' }).answerMatches, false);
  const td = sdk.typedData(a);
  assert.equal(td.types.ZaydenAnswer.length, 8);
  assert.deepEqual(td.types.ZaydenAnswer[6], { name: 'issuedAt', type: 'uint64' });
});

test('Merkle proofs: a two-leaf tree checks out, a wrong sibling does not; open hours give no result', async () => {
  const d1 = `0x${'a1'.repeat(32)}`; const d2 = `0x${'b2'.repeat(32)}`;
  const root = sdk.rootFromProof(d1, [sdk.rootFromProof(d2, [])]);
  assert.equal(root, sdk.rootFromProof(d2, [sdk.rootFromProof(d1, [])]));
  const proof = { digest: d1, periodStart: 0, periodEnd: 3600, closed: true, root, proof: [sdk.rootFromProof(d2, [])], anchored: true, anchorIndex: 7, txHash: null };
  const rpc = fake(() => json({ jsonrpc: '2.0', id: 1, result: `0x${'0'.repeat(63)}1` }));
  const r = await sdk.checkInclusion(proof, { anchors: '0x61dB90e4dF5262B96dC770D8e7fc7965D528e9C8', rpcUrl: 'https://rpc.example', fetch: rpc.f });
  assert.deepEqual(r, { rootMatches: true, onChain: true, note: null });
  assert.match(JSON.parse(rpc.calls[0].body).params[0].data, /^0x[0-9a-f]{8}0{63}7/);
  assert.equal((await sdk.checkInclusion({ ...proof, proof: [d2] })).rootMatches, false);
  assert.equal((await sdk.checkInclusion({ ...proof, closed: false, root: null, proof: null })).rootMatches, null);
});

test('client: paths come from the spec, the key goes in the header, inputs take every documented form', async () => {
  const { f, calls } = fake((u) => json(u.endsWith('/v1/check') ? checkFx : fixture));
  const z = sdk.createZayden({ apiKey: 'zk_test', fetch: f, baseUrl: 'https://api.example/' });
  await z.explain('0x' + 'ab'.repeat(32));
  await z.explain({ token: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', chainId: 8453 });
  await z.explain({ address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', chainId: 'base' });
  const pre = await z.checkBeforeSign({ chainId: 8453, to: '0x1', data: '0x095ea7b3' });
  assert.equal(calls[0].url, 'https://api.example/v1/explain');
  assert.equal(calls[0].headers.authorization, 'Bearer zk_test');
  assert.deepEqual(JSON.parse(calls[0].body), { input: '0x' + 'ab'.repeat(32) });
  assert.deepEqual(JSON.parse(calls[1].body), { input: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', chainId: 8453 });
  assert.equal(JSON.parse(calls[2].body).chainId, 'base');
  assert.deepEqual(JSON.parse(calls[3].body), { chainId: 8453, to: '0x1', data: '0x095ea7b3' });
  assert.equal(calls[3].url, 'https://api.example/v1/check');
  assert.equal(pre.verdict, 'fail'); assert.equal(pre.reasons[0].id, 'unlimited-approval'); assert.equal(pre.level, 'high'); assert.equal(pre.complete, true);
  assert.equal(pre.high[0].id, 'unlimited-approval'); assert.equal(pre.result.kind, 'calldata'); assert.equal(typeof pre.fees.totalText, 'string');
  await z.checkBeforeSign({ chainId: 8453, to: '0x1', data: '0x' }, { policy: { failOn: 'caution', maxFeeUsd: 2 } });
  assert.deepEqual(JSON.parse(calls[4].body).policy, { failOn: 'caution', maxFeeUsd: 2 });
  await z.activity({ chainId: 8453, address: '0xabc' }); await z.holders({ chain: 'base', token: '0xabc' }); await z.record({ limit: 5 }); await z.record();
  assert.equal(calls[5].url, 'https://api.example/v1/explain/activity?chainId=8453&address=0xabc');
  assert.equal(calls[6].url, 'https://api.example/v1/holders/base/0xabc');
  await z.token({ chainId: 8453, token: '0xabc' }); assert.equal(calls.at(-1).url, 'https://api.example/v1/token/8453/0xabc');
  assert.equal(calls[7].url, 'https://api.example/v1/record?limit=5'); assert.equal(calls[8].url, 'https://api.example/v1/record');
  assert.equal(calls[5].headers['content-type'], undefined, 'no content-type on a GET: no CORS preflight');
});

test('keyless: no authorization header at all', async () => {
  const { f, calls } = fake(() => json({ chains: [], reading: 0 }));
  await sdk.createZayden({ fetch: f }).chains();
  assert.equal(calls[0].url, 'https://api.askzayden.xyz/v1/explain/chains');
  assert.equal('authorization' in calls[0].headers, false);
});

test('errors are typed: API codes, retry-after, both error shapes, network, timeout, not JSON', async () => {
  const z = (fn, o = {}) => sdk.createZayden({ fetch: fake(fn).f, ...o });
  const e1 = await z(() => json({ error: { code: 'rate_limited', message: 'Slow down: 10 lookups a minute.' } }, 429, { 'retry-after': '12' })).explain('0xabc').catch((e) => e);
  assert.ok(sdk.isZaydenError(e1)); assert.equal(e1.code, 'rate_limited'); assert.equal(e1.status, 429); assert.equal(e1.retryAfterSec, 12); assert.equal(e1.retryable, true); assert.equal(e1.operation, 'explain');
  const e2 = await z(() => json({ error: { message: 'No route', type: 'invalid_request_error', code: 'not_found' } }, 404)).holders({ chain: 'base', token: '0xabc' }).catch((e) => e);
  assert.equal(e2.code, 'not_found'); assert.equal(e2.notOpenYet, sdk.OPERATIONS.getHolders.status === 'soon');
  const e3 = await z(() => json({ error: { code: 'not_found', message: 'No transaction with this hash' } }, 404)).explain('0xabc').catch((e) => e);
  assert.equal(e3.notOpenYet, false, 'a live route answering 404 is a real not found');
  const e4 = await z(() => { throw new TypeError('fetch failed'); }).status().catch((e) => e);
  assert.equal(e4.code, 'network_error'); assert.equal(e4.status, 0);
  const e5 = await z((u, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new Error('aborted')))), { timeoutMs: 20 }).status().catch((e) => e);
  assert.equal(e5.code, 'timeout');
  const e6 = await z(() => new Response('<html>', { status: 502 })).status().catch((e) => e);
  assert.equal(e6.code, 'source_error', 'a proxy error page while the API is unreachable'); assert.equal(e6.status, 502); assert.equal(e6.retryable, true);
  const e8 = await z(() => new Response('<html>', { status: 500 })).status().catch((e) => e);
  assert.equal(e8.code, 'bad_response');
  const e7 = await z(() => json({ error: { code: 'not_switched_on', message: 'Explain is not switched on yet.' } }, 404)).explain('0xabc').catch((e) => e);
  assert.equal(e7.notOpenYet, true);
  for (const c of ['rate_limited', 'not_switched_on', 'origin_not_allowed', 'chain_not_served']) assert.ok(spec['x-error-codes'].includes(c));
});

test('streaming: events arrive in order whatever the chunk boundaries; keep-alive comments are skipped', async () => {
  const wire = 'event: meta\ndata: {"state":"up","sources":[{"n":1,"title":"T","url":"https://docs.routerhouse.xyz/"}]}\n\n: waking up\n\nevent: delta\ndata: {"text":"Router"}\n\nevent: delta\ndata: {"text":"House [1]"}\n\nevent: done\ndata: {"mode":"answer","answer":"RouterHouse [1]","citations":[]}\n\n';
  for (const size of [1, 7, 64, 4096]) {
    const body = new ReadableStream({ start(c) { const b = new TextEncoder().encode(wire); for (let i = 0; i < b.length; i += size) c.enqueue(b.slice(i, i + size)); c.close(); } });
    const { f, calls } = fake(() => new Response(body, { headers: { 'content-type': 'text/event-stream; charset=utf-8' } }));
    const got = [];
    for await (const ev of sdk.createZayden({ fetch: f }).askStream('What is RouterHouse?')) got.push(ev);
    assert.deepEqual(got.map((e) => e.type), ['meta', 'delta', 'delta', 'done'], `chunk ${size}`);
    assert.equal(got.filter((e) => e.type === 'delta').map((e) => e.text).join(''), 'RouterHouse [1]');
    assert.equal(got.at(-1).answer.mode, 'answer');
    assert.equal(JSON.parse(calls[0].body).stream, true);
  }
  const plain = sdk.createZayden({ fetch: fake(() => json({ mode: 'retrieval_only', answer: 'x', citations: [] })).f });
  const evs = []; for await (const ev of plain.askStream('hello there')) evs.push(ev);
  assert.deepEqual(evs.map((e) => e.type), ['done'], 'a JSON answer (model off) still ends with done');
});

test('tokenProfile: one call for the checks plus the last hour; a failed activity read is null, never invented', async () => {
  const z = sdk.createZayden({ fetch: fake((u) => (u.includes('/activity') || u.includes('/v1/token/') ? json({ error: { code: 'source_error', message: 'x' } }, 502) : json(fixture))).f });
  const p = await z.tokenProfile({ chainId: 8453, token: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' });
  assert.equal(p.activity, null); assert.equal(p.token, null); assert.equal(p.symbol, null); assert.equal(p.explain.kind, fixture.kind);
  const p2 = await sdk.createZayden({ fetch: fake((u) => json(u.includes('/v1/token/') ? tokenFx : fixture)).f }).tokenProfile({ chainId: 8453, token: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' });
  assert.equal(p2.symbol, 'USDC'); assert.equal(p2.decimals, 6); assert.equal(p2.token.price.source, 'cairn'); assert.equal(p2.token.sellTest.state, 'sold');
});

test('verifyVerdict: says who answered the on-chain question', async () => {
  const detail = { verdict: { id: '0x1', signed: true, kind: 'address', level: 'none', issuedAt: 'x', miss: false }, proof: { digest: `0x${'a1'.repeat(32)}`, periodStart: 0, periodEnd: 1, closed: false, root: null, proof: null, anchored: false, anchorIndex: null, txHash: null }, onChain: { checked: false, note: 'its hour is still open' }, where: { chainId: 7878787, testnet: true, anchors: '0x61dB90e4dF5262B96dC770D8e7fc7965D528e9C8' } };
  const v = await sdk.createZayden({ fetch: fake(() => json(detail)).f }).verifyVerdict('0x1');
  assert.equal(v.checkedBy, 'none'); assert.equal(v.included, null); assert.equal(v.testnet, true);
  const v2 = await sdk.createZayden({ fetch: fake(() => json({ ...detail, onChain: { checked: true, included: true } })).f }).verifyVerdict('0x1');
  assert.equal(v2.checkedBy, 'api'); assert.equal(v2.included, true);
});

test('proxy: forwards only spec routes, adds the key, drops cookies', async () => {
  const { f, calls } = fake(() => json({ ok: 1 }));
  const h = sdk.createProxyHandler({ apiKey: 'zk_srv', prefix: '/api/zayden', fetch: f });
  const ok = await h(new Request('https://partner.example/api/zayden/v1/explain', { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'sid=1' }, body: '{"input":"0xabc"}' }));
  assert.equal(ok.status, 200); assert.equal(calls[0].url, 'https://api.askzayden.xyz/v1/explain'); assert.equal(calls[0].headers.authorization, 'Bearer zk_srv'); assert.equal(calls[0].headers.cookie, undefined);
  assert.equal((await h(new Request('https://partner.example/api/zayden/v1/holders/base/0xabc'))).status, 200);
  for (const [m, p] of [['POST', '/v1/chat/completions'], ['GET', '/admin'], ['GET', '/v1/usage'], ['DELETE', '/v1/explain']]) {
    assert.equal((await h(new Request(`https://partner.example/api/zayden${p}`, { method: m }))).status, 404, `${m} ${p}`);
  }
  assert.equal(calls.length, 2);
});

test('the schema check catches a renamed or retyped field', () => {
  const s = spec.components.schemas.ExplainResult;
  assert.deepEqual(conform(fixture, s, spec), []);
  const { headline, ...renamed } = fixture;
  assert.match(conform({ ...renamed, title: headline }, s, spec).join(), /headline: missing/);
  assert.match(conform({ ...fixture, facts: 'none' }, s, spec).join(), /facts: expected array/);
  assert.match(conform({ ...fixture, level: 'safe' }, s, spec).join(), /not one of/);
  // the token read and the check, as recorded from the live API
  assert.deepEqual(conform(tokenFx, spec.components.schemas.TokenRead, spec), []);
  assert.deepEqual(conform(checkFx, spec.components.schemas.CheckResult, spec), []);
  assert.match(conform({ ...checkFx, result: 'ok' }, spec.components.schemas.CheckResult, spec).join(), /not one of/);
});

test('package: no dependencies, ESM under the size budget, CommonJS loads, wording rules', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies, undefined); assert.equal(pkg.peerDependencies, undefined);
  const esm = readdirSync(join(ROOT, 'dist', 'esm')).filter((x) => x.endsWith('.js'));
  const bytes = esm.reduce((n, x) => n + readFileSync(join(ROOT, 'dist', 'esm', x)).length, 0);
  assert.ok(bytes < 40 * 1024, `ESM is ${bytes} bytes; the budget is 40 KB before minifying`);
  const cjs = createRequire(import.meta.url)(join(ROOT, 'dist', 'cjs', 'index.js'));
  assert.equal(typeof cjs.createZayden, 'function'); assert.equal(cjs.OPERATIONS.explain.path, '/v1/explain');
  const text = [readFileSync(join(ROOT, 'README.md'), 'utf8'), JSON.stringify(spec), ...esm.map((x) => readFileSync(join(ROOT, 'dist', 'esm', x), 'utf8'))].join('\n');
  assert.doesNotMatch(text, /Gully AI|gullyai\.xyz/i);
  assert.doesNotMatch(text.replace(/zaydenSafe|Safe\b(?=['"` ]*[:,)}])|\bh\.safe\b/g, ''), /\b(is|are|it's|its|100%|completely|totally) safe\b/i, 'never call anything safe');
});
