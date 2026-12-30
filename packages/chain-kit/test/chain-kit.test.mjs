import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateAdapter, pullRequestUrl, runSuite, abiString } from '../src/index.js';
import { render } from '../scripts/build-explorer.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const schema = JSON.parse(readFileSync(join(ROOT, 'schema', 'chain-adapter.schema.json'), 'utf8'));
const morion = JSON.parse(readFileSync(join(ROOT, 'chains', 'morion-testnet.json'), 'utf8'));
const clone = (x) => JSON.parse(JSON.stringify(x));
const paths = (a) => validateAdapter(a, schema).map((p) => `${p.path} ${p.message}`);

test('every adapter in chains/ is valid and named after its key', () => {
  for (const f of readdirSync(join(ROOT, 'chains'))) {
    const a = JSON.parse(readFileSync(join(ROOT, 'chains', f), 'utf8'));
    assert.deepEqual(validateAdapter(a, schema), [], f); assert.equal(f, `${a.key}.json`);
  }
});

test('the validator says what is wrong in plain words', () => {
  const a = clone(morion); delete a.rpc; a.chainId = '7878787'; a.extra = 1; a.samples.tx = '0x12';
  const got = paths(a);
  assert.ok(got.includes('rpc is missing')); assert.ok(got.includes('chainId must be an integer'));
  assert.ok(got.includes('extra is not a field of the adapter')); assert.ok(got.includes('samples.tx must be a transaction hash: 0x and 64 hex characters'));
  assert.deepEqual(paths([]), [' The file must be one JSON object.']);
  const b = clone(morion); b.nativeToken.symbol = ''; b.contact.email = 'nobody'; b.key = 'Bad Key';
  assert.deepEqual(paths(b), ['key must be lower-case letters, digits and dashes, starting with a letter', 'nativeToken.symbol is empty', 'contact.email must be an email address']);
  assert.doesNotMatch(paths(b).join(), /\^|\$|\\/, 'no pattern syntax in messages');
});

test('rules beyond the schema: sample token in the list, no keys in RPC addresses, testnets say so, no duplicates, http refused', () => {
  let a = clone(morion); a.samples.token = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
  assert.deepEqual(paths(a), ['samples.token must be one of the tokens in tokenList']);
  a = clone(morion); a.rpc[0].url = 'https://rpc.example/v2/0123456789abcdef0123456789abcdef';
  assert.match(paths(a)[0], /private key/);
  a = clone(morion); a.rpc[0].url = 'https://rpc.example/?apikey=abc'; assert.match(paths(a)[0], /private key/);
  a = clone(morion); a.testnet = false; assert.deepEqual(paths(a), ['testnet must be true: the name says this is a test network']);
  a = clone(morion); a.knownContracts.push(clone(a.knownContracts[0])); assert.match(paths(a)[0], /listed twice/);
  a = clone(morion); a.rpc[0].url = 'http://rpc.example'; assert.deepEqual(paths(a), ['rpc[0].url must start with https://']);
  a = clone(morion); a.explorer.type = 'blockscout'; assert.deepEqual(paths(a), ['explorer.apiUrl is needed for a blockscout explorer']);
});

// A fake chain: enough JSON-RPC for the suite, with switches to break one thing at a time.
function fakeChain(o = {}) {
  const word = (n) => `0x${BigInt(n).toString(16).padStart(64, '0')}`;
  const str = (s) => `0x${word(32).slice(2)}${word(s.length).slice(2)}${Buffer.from(s).toString('hex').padEnd(64, '0')}`;
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    if (init.method !== 'POST') { calls.push(String(url)); return String(url).includes('/api/v2/tokens/') ? new Response(JSON.stringify(o.holders ?? { items: [{}, {}] }), { status: o.apiStatus ?? 200 }) : new Response('ok', { status: o.explorerStatus ?? 200 }); }
    const { method, params } = JSON.parse(init.body); calls.push(method);
    const res = (result) => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }));
    const err = (message) => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: -32601, message } }));
    switch (method) {
      case 'eth_chainId': return res(`0x${(o.chainId ?? 7878787).toString(16)}`);
      case 'eth_blockNumber': return res('0x12f');
      case 'eth_getBlockByNumber': return res({ number: '0x12f', timestamp: `0x${(1_797_770_000 - (o.headAge ?? 30)).toString(16)}` });
      case 'eth_getTransactionByHash': return res(o.noTx ? null : { hash: params[0], blockNumber: '0x83', input: '0x095ea7b3' });
      case 'eth_getTransactionReceipt': return res({ status: o.txFailed ? '0x0' : '0x1', logs: [{}, {}] });
      case 'eth_estimateGas': return res('0xaf12');
      case 'eth_call': return params[0].data === '0x95d89b41' ? res(str(o.symbol ?? 'WETH')) : params[0].data === '0x313ce567' ? res(word(18)) : res(word(10n ** 21n));
      case 'eth_getLogs': return o.noLogs ? err('eth_getLogs is not available') : res([{ topics: ['0xddf2', '0xa', '0xb'] }, { topics: ['0xddf2', '0xb', '0xc'] }]);
      case 'eth_getCode': return res(o.noCode ? '0x' : '0x6080');
      default: return err(`the method ${method} does not exist`);
    }
  };
  return { fetchImpl, calls };
}
const suite = (o, a = morion) => runSuite(a, { fetch: fakeChain(o).fetchImpl, now: () => 1_797_770_000_000 });
const status = (r, id) => r.checks.find((c) => c.id === id).status;

test('suite: a healthy chain passes every required check; a missing trace method is only a note', async () => {
  const r = await suite();
  assert.equal(r.passed, true);
  assert.deepEqual(r.checks.map((c) => `${c.id}:${c.status}`), ['rpc:pass', 'head:pass', 'decode:pass', 'simulate:pass', 'token:pass', 'holders:pass', 'explorer:pass', 'known:pass', 'trace:info']);
  assert.match(r.checks.find((c) => c.id === 'holders').detail, /2 transfer\(s\) between 3 address\(es\)/);
});

test('suite: each broken thing fails its own check and the listing', async () => {
  for (const [o, id, re] of [
    [{ chainId: 1 }, 'rpc', /chain id 1, the file says 7878787/], [{ noTx: true }, 'decode', /not found/], [{ txFailed: true }, 'decode', /failed on chain/],
    [{ symbol: 'USDC' }, 'token', /symbol is USDC, the token list says WETH/], [{ noLogs: true }, 'holders', /eth_getLogs/], [{ noCode: true }, 'known', /no code at: WETH9/],
    [{ explorerStatus: 502 }, 'explorer', /answered 502/], [{ headAge: 8 * 86400 }, 'head', /old/],
  ]) {
    const r = await suite(o);
    assert.equal(r.passed, false, id); assert.equal(status(r, id), 'fail', id); assert.match(r.checks.find((c) => c.id === id).detail, re);
  }
});

test('suite: a mainnet must be live (10 minutes); a Blockscout explorer is asked for holders through its API', async () => {
  const main = { ...clone(morion), key: 'example', name: 'Example', testnet: false, explorer: { type: 'blockscout', url: 'https://scan.example', apiUrl: 'https://scan.example' } };
  assert.equal(status(await suite({ headAge: 900 }, main), 'head'), 'fail');
  const f = fakeChain();
  const r = await runSuite(main, { fetch: f.fetchImpl, now: () => 1_797_770_000_000 });
  assert.equal(r.passed, true); assert.match(r.checks.find((c) => c.id === 'holders').detail, /2 holder\(s\) from the Blockscout API/);
  assert.ok(f.calls.includes(`https://scan.example/api/v2/tokens/${morion.samples.token}/holders`)); assert.ok(!f.calls.includes('eth_getLogs'));
  assert.equal(status(await suite({ apiStatus: 500 }, main), 'holders'), 'fail');
});

test('abiString reads both string and bytes32 symbols', () => {
  assert.equal(abiString(`0x${'0'.repeat(62)}20${'0'.repeat(63)}4${Buffer.from('WETH').toString('hex').padEnd(64, '0')}`), 'WETH');
  assert.equal(abiString(`0x${Buffer.from('MKR').toString('hex').padEnd(64, '0')}`), 'MKR');
});

test('the pull request link carries the file, in the chains folder of the Zayden repo', () => {
  const u = new URL(pullRequestUrl(morion));
  assert.equal(u.origin + u.pathname, 'https://github.com/askzayden/zayden-sdk/new/main');
  assert.equal(u.searchParams.get('filename'), 'packages/chain-kit/chains/morion-testnet.json');
  assert.deepEqual(JSON.parse(u.searchParams.get('value')), morion);
});

test('CLI: validate, a broken file exits 1 with the reasons, init prints a valid starter', () => {
  const bin = join(ROOT, 'bin', 'zayden-chain.js');
  assert.match(execFileSync(process.execPath, [bin, 'validate', join(ROOT, 'chains', 'morion-testnet.json')]).toString(), /valid \(Morion Testnet, chain id 7878787\)/);
  const bad = spawnSync(process.execPath, [bin, 'validate', join(ROOT, 'package.json')]);
  assert.equal(bad.status, 1); assert.match(bad.stderr.toString(), /thing\(s\) to fix/);
  assert.deepEqual(validateAdapter(JSON.parse(execFileSync(process.execPath, [bin, 'init']).toString()), schema), []);
  assert.match(execFileSync(process.execPath, [bin]).toString(), /zayden-chain validate <file>/);
});

test('explorer script: built from the source with the widget SRI baked in, and its own SRI is right', () => {
  const js = readFileSync(join(ROOT, 'explorer', 'zayden-explorer-explain.js'), 'utf8');
  assert.equal(js, render(), 'run `npm run build` in chain-kit');
  const w = JSON.parse(readFileSync(join(ROOT, '..', 'widget', 'dist', 'zayden-widget.sri.json'), 'utf8'));
  assert.ok(js.includes(w.integrity)); assert.ok(js.includes(`https://docs.askzayden.xyz/hosted/widget/${w.version}/zayden-widget.js`));
  assert.doesNotMatch(js, /__[A-Z_]+__/);
  const sri = JSON.parse(readFileSync(join(ROOT, 'explorer', 'sri.json'), 'utf8'));
  assert.equal(sri.integrity, `sha384-${createHash('sha384').update(Buffer.from(js)).digest('base64')}`);
});

test('zayden-chain --version prints the version and exits 0; an unknown command still exits 2 with the help', () => {
  const bin = join(ROOT, 'bin', 'zayden-chain.js');
  const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
  for (const flag of ['--version', '-v', 'version']) {
    const r = spawnSync(process.execPath, [bin, flag], { encoding: 'utf8' });
    assert.equal(r.status, 0, flag);
    assert.equal(r.stdout, `zayden-chain ${version} · https://docs.askzayden.xyz/chains/\n`, flag);
    assert.equal(r.stderr, '', flag);
  }
  const bad = spawnSync(process.execPath, [bin, 'nope'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
  assert.match(bad.stdout, /zayden-chain validate <file>/);
  for (const flag of ['--help', '-h', 'help']) assert.equal(spawnSync(process.execPath, [bin, flag]).status, 0, flag);
});

test('submit says where to send the file and links to no private repository; pr is the same command', () => {
  const kit = join(dirname(fileURLToPath(import.meta.url)), '..');
  const run = (cmd) => execFileSync(process.execPath, [join(kit, 'bin', 'zayden-chain.js'), cmd, join(kit, 'chains', 'morion-testnet.json')], { encoding: 'utf8' });
  assert.match(run('submit'), /is valid\. Email it to team@gullylabs\.xyz, or use the form: https:\/\/docs\.askzayden\.xyz\/request-chain\//);
  assert.equal(run('pr'), run('submit'));
  assert.doesNotMatch(run('submit'), /github\.com/);
});
