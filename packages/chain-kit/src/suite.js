// The checks a chain must pass before Zayden lists it. They talk to the chain's own RPC and explorer; nothing is
// taken on trust from the adapter file. Each check answers pass, fail or info with a plain line.
/** @typedef {{ id: string, title: string, required: boolean, status: 'pass' | 'fail' | 'info', detail: string }} Check */

const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const SEL = { name: '0x06fdde03', symbol: '0x95d89b41', decimals: '0x313ce567', totalSupply: '0x18160ddd' };
const hexNum = (h) => (typeof h === 'string' && /^0x[0-9a-f]+$/i.test(h) ? Number(BigInt(h)) : NaN);

export function abiString(hex) {
  const b = (hex ?? '').replace(/^0x/, '');
  if (b.length < 128) { // bytes32 style
    const raw = b.slice(0, 64).replace(/(00)+$/, '');
    return raw ? decodeURIComponent(raw.replace(/../g, '%$&')) : '';
  }
  const len = Number(BigInt(`0x${b.slice(64, 128)}`));
  try { return decodeURIComponent(b.slice(128, 128 + len * 2).replace(/../g, '%$&')); } catch { return ''; }
}

export function createRpc(urls, fetchImpl = fetch, timeoutMs = 20_000) {
  let id = 0;
  return async function rpc(method, params = []) {
    let last = new Error('no RPC endpoint');
    for (const url of urls) {
      try {
        const r = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }), signal: AbortSignal.timeout(timeoutMs) });
        const j = await r.json();
        if (j.error) { last = new Error(String(j.error.message ?? 'RPC error').slice(0, 160)); continue; }
        return j.result;
      } catch (e) { last = e instanceof Error ? e : new Error(String(e)); }
    }
    throw last;
  };
}

/**
 * Run every check. `now` and `fetch` can be replaced in tests.
 * @returns {Promise<{ chain: string, chainId: number, passed: boolean, checks: Check[], ranAt: string }>}
 */
export async function runSuite(adapter, { fetch: fetchImpl = fetch, now = Date.now } = {}) {
  const rpc = createRpc(adapter.rpc.map((r) => r.url), fetchImpl);
  /** @type {Check[]} */ const checks = [];
  const run = async (id, title, required, fn) => {
    try { const r = await fn(); checks.push({ id, title, required, status: r.status ?? 'pass', detail: r.detail }); }
    catch (e) { checks.push({ id, title, required, status: required ? 'fail' : 'info', detail: String(e?.message ?? e).slice(0, 200) }); }
  };
  const need = (ok, msg) => { if (!ok) throw new Error(msg); };

  await run('rpc', 'The RPC answers for this chain id', true, async () => {
    const got = hexNum(await rpc('eth_chainId'));
    need(got === adapter.chainId, `the RPC says chain id ${got}, the file says ${adapter.chainId}`);
    return { detail: `chain id ${got}` };
  });
  await run('head', 'The newest block is recent', true, async () => {
    const b = await rpc('eth_getBlockByNumber', ['latest', false]);
    need(b?.number, 'no latest block');
    const age = Math.max(0, Math.floor(now() / 1000) - hexNum(b.timestamp));
    const limit = adapter.testnet ? 7 * 86400 : 600;
    need(age <= limit, `the newest block is ${age} s old (limit ${limit} s)`);
    return { detail: `block ${hexNum(b.number)}, ${age} s old` };
  });
  await run('decode', 'A transaction can be read with its events', true, async () => {
    const [tx, rc] = await Promise.all([rpc('eth_getTransactionByHash', [adapter.samples.tx]), rpc('eth_getTransactionReceipt', [adapter.samples.tx])]);
    need(tx?.hash, 'samples.tx was not found on this chain'); need(rc, 'no receipt for samples.tx');
    need(rc.status === '0x1', 'samples.tx failed on chain; give one that succeeded');
    need(Array.isArray(rc.logs), 'the receipt has no logs field');
    return { detail: `block ${hexNum(tx.blockNumber)}, ${rc.logs.length} event(s), input ${Math.max(0, (tx.input?.length ?? 2) / 2 - 1)} bytes` };
  });
  await run('simulate', 'A call can be dry-run without sending it', true, async () => {
    const out = await rpc('eth_call', [{ to: adapter.samples.token, data: SEL.decimals }, 'latest']);
    need(typeof out === 'string' && out.length >= 66, 'eth_call gave no result');
    const gas = hexNum(await rpc('eth_estimateGas', [{ to: adapter.samples.token, data: SEL.decimals }]));
    need(gas > 0, 'eth_estimateGas gave no result');
    return { detail: `eth_call and eth_estimateGas answer (${gas} gas)` };
  });
  await run('token', 'A token can be read and matches the token list', true, async () => {
    const call = (data) => rpc('eth_call', [{ to: adapter.samples.token, data }, 'latest']);
    const [sym, dec, sup] = await Promise.all([call(SEL.symbol), call(SEL.decimals), call(SEL.totalSupply)]);
    const symbol = abiString(sym); const decimals = hexNum(dec);
    const listed = adapter.tokenList.find((t) => t.address.toLowerCase() === adapter.samples.token.toLowerCase());
    need(symbol, 'the token has no readable symbol');
    need(listed.symbol === symbol, `the chain says the symbol is ${symbol}, the token list says ${listed.symbol}`);
    need(listed.decimals === decimals, `the chain says ${decimals} decimals, the token list says ${listed.decimals}`);
    need(/^0x[0-9a-f]+$/i.test(sup ?? ''), 'totalSupply could not be read');
    return { detail: `${symbol}, ${decimals} decimals, supply read` };
  });
  await run('holders', 'Holders of a token can be read', true, async () => {
    if (adapter.explorer.type === 'blockscout') {
      const r = await fetchImpl(`${adapter.explorer.apiUrl.replace(/\/+$/, '')}/api/v2/tokens/${adapter.samples.token}/holders`, { signal: AbortSignal.timeout(20_000) });
      need(r.ok, `the explorer API answered ${r.status}`);
      const j = await r.json();
      need(Array.isArray(j.items), 'the explorer API gave no holder list');
      return { detail: `${j.items.length} holder(s) from the Blockscout API` };
    }
    const head = hexNum(await rpc('eth_blockNumber'));
    const from = Math.max(0, head - 2000);
    const logs = await rpc('eth_getLogs', [{ address: adapter.samples.token, fromBlock: `0x${from.toString(16)}`, toBlock: 'latest', topics: [TRANSFER] }]);
    need(Array.isArray(logs), 'eth_getLogs gave no list');
    const who = new Set(logs.flatMap((l) => [l.topics?.[1], l.topics?.[2]]).filter(Boolean));
    return { detail: `${logs.length} transfer(s) between ${who.size} address(es) in the last ${head - from} blocks, read from chain logs` };
  });
  await run('explorer', 'The explorer opens', true, async () => {
    const r = await fetchImpl(adapter.explorer.url, { redirect: 'follow', signal: AbortSignal.timeout(20_000) });
    need(r.status < 500, `the explorer answered ${r.status}`);
    return { detail: `${adapter.explorer.type} explorer answered ${r.status}` };
  });
  await run('known', 'Known contracts have code', true, async () => {
    const list = adapter.knownContracts.slice(0, 20);
    const codes = await Promise.all(list.map((c) => rpc('eth_getCode', [c.address, 'latest'])));
    const empty = list.filter((_, i) => !codes[i] || codes[i] === '0x');
    need(empty.length === 0, `no code at: ${empty.map((c) => c.name).join(', ')}`);
    return { detail: `${list.length} contract(s) checked` };
  });
  await run('trace', 'Traces (optional: deeper checks before signing)', false, async () => {
    await rpc('debug_traceCall', [{ to: adapter.samples.token, data: SEL.decimals }, 'latest', { tracer: 'callTracer' }]);
    return { detail: 'debug_traceCall answers' };
  });

  return { chain: adapter.key, chainId: adapter.chainId, passed: checks.every((c) => !c.required || c.status === 'pass'), checks, ranAt: new Date(now()).toISOString() };
}
