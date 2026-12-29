#!/usr/bin/env node
// zayden-chain: check a chain adapter file and run the listing checks against the chain.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAdapter, runSuite } from '../src/index.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(join(HERE, '..', 'schema', 'chain-adapter.schema.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(join(HERE, '..', 'package.json'), 'utf8'));
const [cmd, file, ...flags] = process.argv.slice(2);
const HELP = `zayden-chain ${pkg.version}: add a chain to Zayden

  zayden-chain init                 print a starter adapter file
  zayden-chain validate <file>      check the file (no network)
  zayden-chain test <file> [--json] validate, then run the listing checks against the chain's RPC and explorer
  zayden-chain submit <file>        check the file and say where to send it
  zayden-chain --version            print the version

Docs: https://docs.askzayden.xyz/chains/`;

function load() {
  if (!file) { console.error('Give the adapter file.\n\n' + HELP); process.exit(2); }
  let a;
  try { a = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.error(`${file} could not be read as JSON: ${e.message}`); process.exit(2); }
  const problems = validateAdapter(a, schema);
  if (problems.length) {
    console.error(`${file}: ${problems.length} thing(s) to fix`);
    for (const p of problems) console.error(`  ${p.path || 'file'} ${p.message}`);
    process.exit(1);
  }
  return a;
}

if (cmd === '--version' || cmd === '-v' || cmd === 'version') console.log(`zayden-chain ${pkg.version} · https://docs.askzayden.xyz/chains/`);
else if (cmd === 'init') process.stdout.write(readFileSync(join(HERE, '..', 'chains', 'morion-testnet.json'), 'utf8'));
else if (cmd === 'validate') { const a = load(); console.log(`${file}: valid (${a.name}, chain id ${a.chainId})`); }
else if (cmd === 'submit' || cmd === 'pr') { load(); console.log(`${file} is valid. Email it to team@gullylabs.xyz, or use the form: https://docs.askzayden.xyz/request-chain/`); }
else if (cmd === 'test') {
  const a = load();
  const r = await runSuite(a);
  if (flags.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`${a.name} (chain id ${a.chainId})`);
    for (const c of r.checks) console.log(`  ${c.status === 'pass' ? 'pass' : c.status === 'fail' ? 'FAIL' : 'info'}  ${c.title}: ${c.detail}`);
    console.log(r.passed ? '\nAll required checks passed. Send it to us:  zayden-chain submit ' + file : '\nNot ready yet: fix the FAIL lines and run it again.');
  }
  process.exit(r.passed ? 0 : 1);
} else { console.log(HELP); process.exit(cmd && cmd !== 'help' && cmd !== '--help' && cmd !== '-h' ? 2 : 0); }
