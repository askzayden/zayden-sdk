// The command line: --help and --version answer with the links and the version, no banner on a pipe or with NO_COLOR,
// and no retired product name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../src/tools.js';
import { LINKS, MARK, banner, bannerOn, versionLine } from '../src/brand.js';

const bin = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = (args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' }, input: '' });
const RETIRED = /Gully (ID|Pay|RPC|AI|Multisig|Chain|Studio)\b|@gullylabs\//;

test('--help: setup, links, update line; plain text; no retired name', () => {
  const r = run(['--help']);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
  assert.doesNotMatch(r.stderr, /\u001b/);
  assert.doesNotMatch(r.stderr, RETIRED);
  for (const v of Object.values(LINKS)) assert.ok(r.stderr.includes(v), v);
  assert.ok(r.stderr.includes('npm install -g @askzayden/mcp@latest'));
  assert.equal(r.stderr.split('\n')[0], `Zayden MCP ${VERSION}: read-only MCP server for Zayden (docs answers, Explain, onchain reads)`);
});

test('--version: version and docs URL on one line', () => {
  assert.equal(run(['--version']).stdout, `zayden-mcp ${VERSION} · https://docs.askzayden.xyz/mcp/\n`);
  assert.equal(versionLine(VERSION), `zayden-mcp ${VERSION} · https://docs.askzayden.xyz/mcp/`);
});

test('banner: six ASCII lines in the kit blue, only on a colour terminal', () => {
  assert.equal(MARK.length, 6);
  for (const row of MARK) assert.match(row, /^[\x20-\x7e]{1,12}$/);
  const b = banner(true);
  assert.equal(b.trimEnd().split('\n').length, 6);
  assert.ok(b.includes('\u001b[38;2;26;152;255m'));
  assert.equal(banner(false), '');
  assert.equal(bannerOn({ isTTY: true }, { NO_COLOR: '1' }), false);
  assert.equal(bannerOn({ isTTY: true }, { TERM: 'dumb' }), false);
  assert.equal(bannerOn({ isTTY: true }, { CI: 'true' }), false);
  assert.equal(bannerOn({ isTTY: false }, {}), false);
  assert.equal(bannerOn({ isTTY: true }, {}), true);
});
