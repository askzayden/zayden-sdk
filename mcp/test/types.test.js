// @askzayden/mcp ships type declarations: a TypeScript project that imports it must not get TS7016
// ("could not find a declaration file"). The declarations name every export of src/index.js and are in the tarball.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as api from '../src/index.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

test('package.json points TypeScript at declarations that are packed', () => {
  assert.equal(pkg.types, './src/index.d.ts');
  assert.deepEqual(pkg.exports['.'], { types: './src/index.d.ts', default: './src/index.js' });
  assert.ok(existsSync(join(ROOT, pkg.types)), 'the declaration file exists');
  assert.ok(pkg.files.some((f) => pkg.types.replace(/^\.\//, '').startsWith(f)), 'the declaration file is inside "files"');
});

test('every export of src/index.js is declared, and nothing else', () => {
  const dts = readFileSync(join(ROOT, 'src', 'index.d.ts'), 'utf8');
  const declared = new Set([...dts.matchAll(/^export (?:declare )?(?:const|function|class) (\w+)/gm)].map((m) => m[1]));
  assert.deepEqual([...declared].sort(), Object.keys(api).sort());
});

test('a strict TypeScript project compiles against the package (no TS7016)', (t) => {
  // The compiler is the one the packages workspace installs; this package has no TypeScript of its own.
  let tsc;
  try { tsc = join(dirname(createRequire(join(ROOT, '..', 'packages', 'x.js')).resolve('typescript/package.json')), 'bin', 'tsc'); }
  catch { return t.skip('TypeScript is not installed (run npm ci in packages/ to include this check)'); }
  if (!existsSync(join(ROOT, 'node_modules', '@modelcontextprotocol', 'sdk'))) return t.skip('dependencies are not installed');
  const dir = mkdtempSync(join(ROOT, '.types-check-'));
  try {
    writeFileSync(join(dir, 'use.ts'), [
      "import { createZaydenMcp, TOOLS, VERSION, ZaydenError, makeCtx, runTool, serveHttp, type ZaydenTool } from '@askzayden/mcp';",
      "const server = createZaydenMcp({ apiKey: 'k', timeoutMs: 1000 });",
      'const names: string[] = TOOLS.map((t: ZaydenTool) => t.name);',
      'const v: string = VERSION;',
      "const e = new ZaydenError('bad_input', 'x'); const code: string = e.code;",
      'export const out = runTool(makeCtx(), TOOLS[0]!, {}).then((r) => r.content[0]!.text);',
      'export { server, names, v, code, serveHttp };',
      '// @ts-expect-error the options are checked',
      'createZaydenMcp({ apiKey: 1 });',
    ].join('\n'));
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({
      compilerOptions: { strict: true, noEmit: true, module: 'nodenext', moduleResolution: 'nodenext', target: 'es2022', skipLibCheck: true, types: [], noUncheckedIndexedAccess: true },
      files: ['use.ts'],
    }));
    const r = spawnSync(process.execPath, [tsc, '-p', dir], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
