// Real-browser run of the hosted script: every element at 390 and 1440, dark and light, with recorded API answers.
// `node test/e2e.mjs [--shots <dir>]`. Exits 1 on the first broken rule.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { activity, holders } from './fixtures/make.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const fx = (n) => JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', n), 'utf8'));
const usdc = fx('explain-usdc-base.json'); const approve = fx('explain-approve-unlimited.json');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });
const sri = JSON.parse(readFileSync(join(ROOT, 'dist', 'zayden-widget.sri.json'), 'utf8'));
const TOKEN = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const fails = [];
const check = (ok, msg) => { if (!ok) { fails.push(msg); console.log(`  FAIL ${msg}`); } };

const page = (theme, holdersLive) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;padding:16px;background:${theme === 'light' ? '#E6ECEC' : '#04080A'};font-family:system-ui,sans-serif}main{max-width:720px;margin:0 auto;display:grid;gap:16px}.partner{--zayden-accent:#ff5a1f;--zayden-accent-fg:#1a0a00;--zayden-radius:4px}</style></head>
<body><main>
<zayden-explain-button id="btn" theme="${theme}" input="${TOKEN}" chain-id="8453"></zayden-explain-button>
<zayden-explain-button id="lnk" theme="${theme}" mode="link" chain="base" input="${TOKEN}" label="Explain with Zayden" size="sm"></zayden-explain-button>
<zayden-answer-card id="ans" theme="${theme}" input="${TOKEN}" chain-id="8453"></zayden-answer-card>
<zayden-token-card id="tok" theme="${theme}" token="${TOKEN}" chain-id="8453"></zayden-token-card>
<zayden-presign-card id="pre" theme="${theme}"></zayden-presign-card>
<div class="partner"><zayden-holder-map id="hol" theme="${theme}" token="${TOKEN}" chain="base" attribution="off"></zayden-holder-map></div>
<zayden-answer-card id="empty" theme="${theme}"></zayden-answer-card>
<zayden-answer-card id="bad" theme="${theme}" input="0xdead" chain-id="8453"></zayden-answer-card>
</main><script src="https://docs.askzayden.xyz/hosted/widget/${sri.version}/zayden-widget.js" integrity="${sri.integrity}" crossorigin="anonymous"></script>
<script>document.getElementById('pre').tx = { chainId: 8453, to: '${TOKEN}', from: '0x0000000000000000000000000000000000000001', data: '0x095ea7b3' };</script></body></html>`;

const browser = await chromium.launch();
for (const [w, hgt] of [[390, 844], [1440, 900]]) for (const theme of ['dark', 'light']) {
  const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
  const cors = { 'access-control-allow-origin': '*' };
  await p.route('https://docs.askzayden.xyz/hosted/**', (r) => r.fulfill({ body: readFileSync(join(ROOT, 'dist', 'zayden-widget.js')), contentType: 'text/javascript', headers: cors }));
  await p.route('https://askzayden.xyz/assets/chains/**', (r) => r.fulfill({ body: readFileSync(join(ROOT, '..', '..', 'web', 'public', 'assets', 'chains', 'base.svg')), contentType: 'image/svg+xml' }));
  await p.route('https://api.askzayden.xyz/**', async (r) => {
    const u = new URL(r.request().url()); const json = (b, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(b) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS' } });
    if (u.pathname === '/v1/explain') { const b = r.request().postDataJSON(); return b.input === '0xdead' ? json({ error: { code: 'bad_input', message: 'Paste a transaction hash (66 characters), an address (42 characters) or call data.' } }, 400) : json(b.data ? approve : usdc); }
    if (u.pathname === '/v1/check') return json({ result: 'fail', text: 'This breaks your policy. Do not sign on this answer.', reasons: [], policy: {}, flags: [], notChecked: [], card: approve, asOf: approve.asOf });
    if (u.pathname === '/v1/explain/activity') return json(activity);
    if (u.pathname.startsWith('/v1/holders/')) return w === 390 ? json(JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', 'holders-unavailable-live.json'), 'utf8'))) : json(holders);
    return json({ error: { code: 'not_found', message: 'Not found.' } }, 404);
  });
  await p.route('https://partner.example/', (r) => r.fulfill({ contentType: 'text/html', body: page(theme) }));
  await p.goto('https://partner.example/');
  const tag = `${w} ${theme}`;
  console.log(tag);
  await p.locator('#ans .card[data-level]').waitFor({ timeout: 10_000 });
  await p.locator('#tok .spark polyline').waitFor(); await p.locator('#pre .card[data-level]').waitFor();
  check((await p.locator('#ans h3').textContent()) === usdc.headline, `${tag}: answer card shows the headline`);
  check((await p.locator('#ans .chip').first().textContent()).trim() === 'No known risks found', `${tag}: level chip wording`);
  check((await p.locator('#pre .card').getAttribute('data-tone')) === 'look', `${tag}: pre-sign card tone`);
  check((await p.locator('#pre .find li').count()) === 1, `${tag}: pre-sign card lists the finding`);
  check(await p.locator('#empty .empty').isVisible(), `${tag}: empty state`);
  check((await p.locator('#bad [role=alert]').textContent()).includes('Paste a transaction hash'), `${tag}: error in plain words`);
  if (w === 390) check((await p.locator('#hol .empty').textContent()).includes('could not be read'), `${tag}: holders says so when the map could not be read (the live answer for a large token)`);
  else {
    check((await p.locator('#hol .bars li').count()) === 5, `${tag}: holders lists five holders`);
    check((await p.locator('#hol .bar i').first().evaluate((e) => getComputedStyle(e).backgroundColor)) === 'rgb(255, 90, 31)', `${tag}: a partner's --zayden-accent is used`);
    check((await p.locator('#hol .foot img').count()) === 0, `${tag}: attribution="off" hides the Zayden line`);
  }
  // the Explain button opens the answer in place
  const btn = p.locator('#btn button.btn');
  const box = await btn.boundingBox();
  check(box.height >= 44, `${tag}: Explain button is ${box.height}px tall (44 minimum)`);
  await btn.click(); await p.locator('#btn .pop .card[data-level]').waitFor();
  check((await btn.getAttribute('aria-expanded')) === 'true', `${tag}: button says it is expanded`);
  check((await p.locator('#lnk a').getAttribute('href')) === `https://askzayden.xyz/x/base/${TOKEN}`, `${tag}: link mode opens the Explorer`);
  await btn.focus(); await p.keyboard.press('Enter');
  check(!(await p.locator('#btn .pop').isVisible()), `${tag}: keyboard closes it again`);
  await p.locator('#ans button.more').click();
  check((await p.locator('#ans dd:visible').count()) === usdc.facts.length, `${tag}: "All checks" shows every check`);
  const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(over <= 0, `${tag}: no sideways scroll (${over}px)`);
  const imgs = await p.evaluate(() => [...document.querySelectorAll('*')].flatMap((e) => (e.shadowRoot ? [...e.shadowRoot.querySelectorAll('img')] : [])).filter((i) => !i.complete || i.naturalWidth === 0).length);
  check(imgs === 0, `${tag}: ${imgs} broken image(s)`);
  check(errors.length === 0, `${tag}: page errors: ${errors.join(' | ')}`);
  if (shots) await p.screenshot({ path: join(shots, `widget-${w}-${theme}.png`), fullPage: true });
  await ctx.close();
}
// the live chart: a frame of its own, made when the visitor is near, sized by the frame's own word only
{
  const PEED = 'CBzRmZti7kHpVKLqH8qzJPtoZQ5tGfhn9e1GRi92deep';
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const asked = [];
  await p.route('https://askzayden.xyz/embed/chart/**', (r) => { asked.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;height:731px"><script>parent.postMessage({ zaydenChart: "height", height: 731 }, "*")</script></body>' }); });
  await p.route('https://partner.example/chart', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><body style="margin:0"><zayden-chart id="a" chain="solana" token="${PEED}"></zayden-chart><zayden-chart id="b" chain="solana" token="${PEED}" period="1d" theme="light" attribution="off"></zayden-chart><zayden-chart id="c" chain="solana"></zayden-chart><div style="height:4000px"></div><zayden-chart id="far" chain="solana" token="${PEED}"></zayden-chart></body>` }));
  await p.goto('https://partner.example/chart'); await p.addScriptTag({ path: join(ROOT, 'dist', 'zayden-widget.js') });
  await p.locator('#a iframe').waitFor({ state: 'attached', timeout: 10_000 });
  check((await p.locator('#a iframe').getAttribute('src')) === `https://askzayden.xyz/embed/chart/solana/${PEED}?theme=dark&by=1`, 'chart: the line is on by default');
  check((await p.locator('#b iframe').getAttribute('src')) === `https://askzayden.xyz/embed/chart/solana/${PEED}?period=1d&theme=light`, 'chart: attribution="off" leaves it to Zayden');
  check((await p.locator('#c').evaluate((e) => e.shadowRoot.textContent)).includes('needs a chain and a token'), 'chart: no token says so, and makes no frame');
  check((await p.locator('#far').evaluate((e) => e.shadowRoot.querySelector('iframe'))) === null, 'chart: far down the page no frame is made yet');
  await p.waitForFunction(() => document.querySelector('#a').shadowRoot.querySelector('iframe').style.height === '731px', null, { timeout: 10_000 }).catch(() => {});
  check((await p.locator('#a iframe').evaluate((e) => e.style.height)) === '731px', 'chart: the frame sets its own height');
  await p.evaluate(() => postMessage({ zaydenChart: 'height', height: 1234 }, '*')); await p.waitForTimeout(200);
  check((await p.locator('#a iframe').evaluate((e) => e.style.height)) === '731px', 'chart: a height from anyone else is not taken');
  check((await p.locator('#a iframe').getAttribute('title')) === 'Live chart by Zayden', 'chart: the frame has a name for screen readers');
  await p.locator('#far').scrollIntoViewIfNeeded(); await p.locator('#far iframe').waitFor({ state: 'attached', timeout: 10_000 }).catch(() => {});
  check((await p.locator('#far iframe').count()) === 1, 'chart: near the visitor the frame is made');
  check(asked.length >= 2, 'chart: the frame was asked for');
  await ctx.close();
}
// reduced motion: nothing animates
{
  const ctx = await browser.newContext({ reducedMotion: 'reduce' }); const p = await ctx.newPage();
  await p.setContent('<zayden-answer-card></zayden-answer-card>'); await p.addScriptTag({ path: join(ROOT, 'dist', 'zayden-widget.js') });
  const anim = await p.locator('zayden-answer-card .pulse').evaluate((e) => getComputedStyle(e).animationName);
  check(anim === 'none', `reduced motion: animation is ${anim}`);
  await ctx.close();
}
await browser.close();
if (fails.length) { console.log(`\n${fails.length} failure(s)`); process.exit(1); }
console.log('widget e2e: all checks passed');
