// Live check with the official MCP client (run by the deploy inside the image, and by hand):
//   node live-check.mjs <url of /mcp> [--deep]
// Lists the tools, checks every one is a read with a title, and calls the two that cost nothing (status, chains).
// --deep also calls zayden_read_chain, zayden_explain and zayden_ask once each. A structured "limit reached" answer
// counts as working (that is the right answer at a limit); anything else that is not ok fails the check.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const url = process.argv[2];
const deep = process.argv.includes('--deep');
if (!url) { console.error('usage: node live-check.mjs <url of /mcp> [--deep]'); process.exit(2); }
const WANT = ['zayden_ask', 'zayden_explain', 'zayden_token_profile', 'zayden_check_before_sign', 'zayden_read_chain', 'zayden_chains', 'zayden_status'];
const USDC_BASE = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
let bad = 0;
const say = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad += 1; };

const c = new Client({ name: 'zayden-mcp-live-check', version: '1.0.0' });
try {
  await c.connect(new StreamableHTTPClientTransport(new URL(url)));
  const v = c.getServerVersion();
  say(v?.name === 'zayden', `server ${v?.name} ${v?.version}`);
  const { tools } = await c.listTools();
  say(JSON.stringify(tools.map((t) => t.name)) === JSON.stringify(WANT), `tools: ${tools.map((t) => t.name).join(', ')}`);
  say(tools.every((t) => t.title && t.annotations?.readOnlyHint === true && t.annotations?.destructiveHint === false), 'every tool has a title and is marked read-only');
  const calls = [['zayden_status', {}], ['zayden_chains', {}]];
  if (deep) calls.push(['zayden_read_chain', { chainId: 8453, subject: USDC_BASE }], ['zayden_explain', { input: USDC_BASE, chainId: 8453 }], ['zayden_ask', { question: 'What is Zayden Lens?' }]);
  for (const [name, args] of calls) {
    const r = await c.callTool({ name, arguments: args });
    let body = null; try { body = JSON.parse(r.content?.[0]?.text ?? ''); } catch { /* not JSON */ }
    const limit = body?.error && ['rate_limited', 'daily_limit'].includes(body.error.code);
    say(body?.ok === true || limit, `${name}: ${body?.ok ? 'answered' : limit ? `limit reached (${body.error.code})` : `error ${body?.error?.code ?? 'unreadable'}`}`);
    if (name === 'zayden_chains' && body?.ok) say(body.data.chains.length > 0 && body.data.chains.some((x) => x.state === 'ok' && x.latestBlock > 0), `chains read: ${body.data.chains.filter((x) => x.state === 'ok').length} of ${body.data.chains.length}`);
    if (name === 'zayden_ask' && body?.ok) say(body.data.sources.length > 0 || body.data.mode === 'not_in_docs', `ask mode ${body.data.mode}, ${body.data.sources.length} sources`);
  }
  await c.close();
} catch (e) {
  say(false, `client error: ${String(e?.message ?? e).slice(0, 200)}`);
}
process.exit(bad ? 1 : 0);
