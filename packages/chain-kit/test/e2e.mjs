// Real-browser run of the explorer script on a stand-in single-page explorer: the button appears on transaction and
// address pages, follows in-app navigation, and goes away elsewhere.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const widget = readFileSync(join(ROOT, '..', 'widget', 'dist', 'zayden-widget.js'));
const script = readFileSync(join(ROOT, 'explorer', 'zayden-explorer-explain.js'));
const sri = JSON.parse(readFileSync(join(ROOT, 'explorer', 'sri.json'), 'utf8'));
const TX = `0x${'ab'.repeat(32)}`; const ADDR = `0x${'cd'.repeat(20)}`;
const fails = []; const check = (ok, m) => { if (!ok) { fails.push(m); console.log(`  FAIL ${m}`); } };
const browser = await chromium.launch();
for (const w of [390, 1440]) {
  const p = await (await browser.newContext({ viewport: { width: w, height: 800 } })).newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.route('https://docs.askzayden.xyz/hosted/**', (r) => r.fulfill({ body: r.request().url().includes('explorer') ? script : widget, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.route('https://scan.example/**', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><title>Explorer</title><h1>Explorer</h1><script src="https://docs.askzayden.xyz/hosted/explorer/${sri.version}/zayden-explorer-explain.js" integrity="${sri.integrity}" crossorigin="anonymous" data-chain="morion-testnet" data-chain-id="7878787" defer></script>` }));
  await p.goto(`https://scan.example/tx/${TX}`);
  const link = p.locator('[data-zayden-explain] zayden-explain-button a');
  await link.waitFor({ timeout: 10_000 });
  check((await link.getAttribute('href')) === `https://askzayden.xyz/x/morion-testnet/${TX}`, `${w}: transaction link`);
  check((await link.textContent()).includes('Explain this transaction'), `${w}: transaction label`);
  await p.evaluate((a) => history.pushState({}, '', `/address/${a}?tab=txs`), ADDR);
  await p.waitForFunction((a) => document.querySelector('[data-zayden-explain] zayden-explain-button')?.getAttribute('input') === a, ADDR);
  check((await p.locator('[data-zayden-explain] zayden-explain-button a').getAttribute('href')) === `https://askzayden.xyz/x/morion-testnet/${ADDR}`, `${w}: follows in-app navigation`);
  await p.evaluate(() => history.pushState({}, '', '/blocks'));
  await p.waitForFunction(() => !document.querySelector('[data-zayden-explain]'));
  check((await p.locator('[data-zayden-explain]').count()) === 0, `${w}: no button on other pages`);
  await p.evaluate((t) => history.pushState({}, '', `/tx/${t}`), TX);
  await p.locator('[data-zayden-explain] zayden-explain-button a').waitFor();
  const box = await p.locator('[data-zayden-explain]').boundingBox();
  check(box.x >= 0 && box.x + box.width <= w && box.height >= 44, `${w}: the button fits the screen (${Math.round(box.x)}+${Math.round(box.width)}) and is 44 px tall`);
  check((await p.locator('script[data-zayden-widget]').count()) === 1, `${w}: the widget script is loaded once`);
  check(errors.length === 0, `${w}: page errors ${errors.join(' | ')}`);
}
await browser.close();
if (fails.length) process.exit(1);
console.log('explorer script e2e: all checks passed');
