// ESM + types by tsc; CommonJS as one file by esbuild, with the same type files next to it.
import { rmSync, writeFileSync, readdirSync, readFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { tsc } from '../../scripts/tsc.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
tsc(ROOT, '-p', 'tsconfig.json');
await build({ entryPoints: [join(ROOT, 'src', 'index.ts')], outfile: join(ROOT, 'dist', 'cjs', 'index.js'), bundle: true, format: 'cjs', platform: 'neutral', target: 'es2022', logLevel: 'warning' });
for (const f of readdirSync(join(ROOT, 'dist', 'esm'))) if (f.endsWith('.d.ts')) copyFileSync(join(ROOT, 'dist', 'esm', f), join(ROOT, 'dist', 'cjs', f));
writeFileSync(join(ROOT, 'dist', 'cjs', 'package.json'), '{ "type": "commonjs" }\n');
const size = readdirSync(join(ROOT, 'dist', 'esm')).filter((f) => f.endsWith('.js')).reduce((n, f) => n + readFileSync(join(ROOT, 'dist', 'esm', f)).length, 0);
console.log(`@askzayden/sdk built: ESM ${(size / 1024).toFixed(1)} KB`);
