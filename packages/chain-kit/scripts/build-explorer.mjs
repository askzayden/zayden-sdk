// Writes explorer/zayden-explorer-explain.js from scripts/explorer.src.js with the hosted widget's address and SRI hash
// baked in (from ../widget/dist/zayden-widget.sri.json), and explorer/sri.json for this script itself.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const HOSTED = 'https://docs.askzayden.xyz/hosted';
export function render() {
  const sri = JSON.parse(readFileSync(join(ROOT, '..', 'widget', 'dist', 'zayden-widget.sri.json'), 'utf8'));
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  return readFileSync(join(ROOT, 'scripts', 'explorer.src.js'), 'utf8').replace('__VERSION__', pkg.version).replace('__WIDGET_SRC__', `${HOSTED}/widget/${sri.version}/zayden-widget.js`).replace('__WIDGET_SRI__', sri.integrity);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const js = render(); const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  mkdirSync(join(ROOT, 'explorer'), { recursive: true });
  writeFileSync(join(ROOT, 'explorer', 'zayden-explorer-explain.js'), js);
  const buf = Buffer.from(js);
  writeFileSync(join(ROOT, 'explorer', 'sri.json'), `${JSON.stringify({ file: 'zayden-explorer-explain.js', version: pkg.version, bytes: buf.length, integrity: `sha384-${createHash('sha384').update(buf).digest('base64')}` }, null, 2)}\n`);
  console.log(`explorer script written (${buf.length} bytes)`);
}
