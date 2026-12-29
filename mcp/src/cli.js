#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createZaydenMcp } from './server.js';
import { serveHttp } from './http.js';
import { VERSION, DEFAULT_API } from './tools.js';
import { LINKS, NPM_PACKAGE, banner, bannerOn, versionLine } from './brand.js';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const env = process.env;
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; };

if (flag('--version') || flag('-v')) {
  const b = banner(bannerOn(process.stdout, env));
  if (b) console.log(b);
  console.log(versionLine(VERSION));
  process.exit(0);
}
if (flag('--help') || flag('-h')) {
  // help goes to stderr: stdout is the protocol channel of this command
  const b = banner(bannerOn(process.stderr, env));
  if (b) console.error(b);
  console.error(`Zayden MCP ${VERSION}: read-only MCP server for Zayden (docs answers, Explain, onchain reads)

  zayden-mcp                      stdio (Claude Desktop, Claude Code, Cursor, VS Code)
  zayden-mcp --http [--port 3334] [--host 127.0.0.1]
                                  streamable HTTP at /mcp (stateless). Binds to this computer only by default.

Environment (all optional):
  ZAYDEN_API_KEY   your Zayden API key (gai_...). Without it the free limits per network address apply.
  ZAYDEN_API_URL   Zayden API base. Default ${DEFAULT_API}

Hosted at https://mcp.askzayden.xyz/mcp (no install).

Links
  site     ${LINKS.site}
  docs     ${LINKS.docs}
  status   ${LINKS.status}
  support  ${LINKS.support}
  update   npm install -g ${NPM_PACKAGE}@latest`);
  process.exit(0);
}

const apiBase = env.ZAYDEN_API_URL || DEFAULT_API;

if (flag('--http')) {
  serveHttp({
    port: num(opt('--port', env.PORT), 3334),
    host: opt('--host', env.HOST ?? '127.0.0.1'),
    apiBase,
    trustRealIp: env.ZAYDEN_MCP_TRUST_REAL_IP === '1',
    forwardIp: env.ZAYDEN_MCP_FORWARD_IP === '1',
    limit: { rps: num(env.ZAYDEN_MCP_RPS, 5), burst: num(env.ZAYDEN_MCP_BURST, 30) },
    keyLimit: { rps: num(env.ZAYDEN_MCP_KEY_RPS, 10), burst: num(env.ZAYDEN_MCP_KEY_BURST, 60) },
    ...(env.OPENAI_APPS_CHALLENGE ? { challenge: env.OPENAI_APPS_CHALLENGE.trim() } : {}),
  });
} else {
  const key = env.ZAYDEN_API_KEY?.trim();
  const server = createZaydenMcp({ apiBase, ...(key ? { apiKey: key } : {}) });
  await server.connect(new StdioServerTransport());
  // stdout carries the protocol: say hello on stderr only, never the key
  console.error(`zayden-mcp ${VERSION} ready on stdio`);
}
