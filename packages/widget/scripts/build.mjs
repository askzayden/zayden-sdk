// dist/index.js: ESM for bundlers (imports @askzayden/sdk). dist/zayden-widget.js: one minified script for a <script> tag
// (the SDK inside), with its SRI hash in dist/zayden-widget.sri.json.
import { rmSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { tsc } from '../../scripts/tsc.mjs';
import { generate } from './assets.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
writeFileSync(join(ROOT, 'src', 'assets.gen.ts'), generate());
if (!readFileSync(join(ROOT, 'src', 'index.ts'), 'utf8').includes(`VERSION = '${pkg.version}'`)) throw new Error('src/index.ts VERSION is not the package version');
tsc(ROOT, '-p', 'tsconfig.json');
const common = { bundle: true, target: 'es2020', logLevel: 'warning', legalComments: 'none' };
await build({ ...common, entryPoints: [join(ROOT, 'src', 'index.ts')], outfile: join(ROOT, 'dist', 'index.js'), format: 'esm', external: ['@askzayden/sdk'] });
await build({ ...common, entryPoints: [join(ROOT, 'src', 'index.ts')], outfile: join(ROOT, 'dist', 'index.cjs'), format: 'cjs', external: ['@askzayden/sdk'] });
const banner = `/*! @askzayden/widget ${pkg.version} | MIT | https://docs.askzayden.xyz/widgets/ | icons: Lucide (ISC) */`;
await build({ ...common, entryPoints: [join(ROOT, 'src', 'auto.ts')], outfile: join(ROOT, 'dist', 'zayden-widget.js'), format: 'iife', globalName: 'ZaydenWidget', minify: true, banner: { js: banner } });
const buf = readFileSync(join(ROOT, 'dist', 'zayden-widget.js'));
const sri = { file: 'zayden-widget.js', version: pkg.version, bytes: buf.length, integrity: `sha384-${createHash('sha384').update(buf).digest('base64')}`, sha256: createHash('sha256').update(buf).digest('hex') };
writeFileSync(join(ROOT, 'dist', 'zayden-widget.sri.json'), `${JSON.stringify(sri, null, 2)}\n`);
console.log(`@askzayden/widget built: hosted script ${(buf.length / 1024).toFixed(1)} KB, ${sri.integrity}`);
