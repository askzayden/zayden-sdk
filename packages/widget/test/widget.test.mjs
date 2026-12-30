import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as w from '../dist/index.js';
import { activity, holders } from './fixtures/make.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const fx = (n) => JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', n), 'utf8'));
const usdc = fx('explain-usdc-base.json'); const approve = fx('explain-approve-unlimited.json');

test('answer view: level wording never promises anything; machine markers are cut from the summary', () => {
  const v = w.answerView(usdc);
  assert.equal(v.level, 'none'); assert.equal(v.chip, 'No known risks found');
  assert.doesNotMatch(v.summary, /\[f?\d+\]/); assert.ok(v.summary.length > 20);
  assert.equal(v.openUrl, 'https://askzayden.xyz/x/base/0x833589fcd6edb6e08f4c7c32d4f71b54bda02913');
  assert.equal(v.signed, true);
  for (const l of Object.values(w.LEVEL_LABEL)) assert.doesNotMatch(l, /\bsafe\b|\bok\b|secure|verified/i);
  assert.equal(w.answerView({ ...usdc, level: 'something-new' }).level, 'unknown', 'an unknown level is shown as incomplete, never as fine');
});

test('an unavailable check reads "Not checked", never a made-up value', () => {
  const v = w.answerView({ ...usdc, facts: [{ key: 'k', label: 'Holder share', value: null, display: null, source: 'holders', status: 'unavailable', note: 'source down' }] });
  assert.deepEqual(v.facts[0], { label: 'Holder share', value: 'Not checked', unavailable: true, note: 'source down' });
});

test('check before signing: caution and high come first, incomplete is said, the plain case still asks to check details', () => {
  const c = w.preSignView(approve);
  assert.equal(c.tone, 'look'); assert.equal(c.findings[0].title, 'Unlimited spending permission'); assert.match(c.action, /before you sign/);
  const hi = w.preSignView({ ...approve, level: 'high', findings: [{ id: 'a', level: 'caution', title: 'c' }, { id: 'b', level: 'high', title: 'h' }] });
  assert.equal(hi.tone, 'stop'); assert.equal(hi.findings[0].title, 'h'); assert.match(hi.action, /^Stop/);
  const inc = w.preSignView({ ...usdc, level: 'unknown', checksComplete: false });
  assert.equal(inc.tone, 'look'); assert.match(inc.action, /could not run/);
  const plain = w.preSignView(usdc);
  assert.equal(plain.tone, 'plain'); assert.match(plain.action, /No known risks found by these checks/); assert.doesNotMatch(plain.action, /\bsafe\b/i);
});

test('sparkline: real buckets become points; an hour with no transfers is one line of text, not a flat chart', () => {
  const s = w.sparkOf(activity);
  assert.equal(s.points.split(' ').length, 24); assert.equal(s.empty, false); assert.ok(s.total > 0);
  assert.equal(w.sparkOf({ ...activity, buckets: activity.buckets.map((b) => ({ ...b, transfersIn: 0, transfersOut: 0 })) }).empty, true);
  assert.equal(w.sparkOf(null), null);
});

test('holders view: biggest first, bars scaled to the top holder, missing numbers say "not read"', () => {
  const v = w.holderView(holders);
  assert.deepEqual(v.rows.map((r) => r.pct), [31.5, 12.25, 9.1, 4.02, 0.75]);
  assert.equal(v.rows[0].width, 100); assert.equal(v.rows[3].name, 'Liquidity pool'); assert.equal(v.rows[4].pctText, '0.75%');
  assert.equal(v.stats[0].value, '1,234'); assert.equal(v.fullUrl, 'https://askzayden.xyz/x/base/0x833589fcd6edb6e08f4c7c32d4f71b54bda02913/holders');
  assert.equal(w.holderView({ ...holders, metrics: {}, holders: {} }).stats[1].value, 'not read');
});

test('errors in plain words: soon, site not listed, limits, network', () => {
  assert.deepEqual(w.errorText({ notOpenYet: true, code: 'not_found' }), { text: 'This is not switched on yet. Soon.', soon: true, retry: false });
  assert.match(w.errorText({ code: 'origin_not_allowed' }).text, /site owner/);
  assert.equal(w.errorText({ code: 'rate_limited', message: 'Slow down: 10 lookups a minute.' }).retry, true);
  assert.equal(w.errorText({ code: 'daily_limit', message: 'Daily limit reached.' }).retry, false);
  assert.match(w.errorText({ code: 'network_error' }).text, /could not be reached/);
  assert.match(w.errorText(new Error('boom')).text, /boom/);
});

test('the Zayden mark is the kit file, byte for byte; six elements are exported', () => {
  const gen = readFileSync(join(ROOT, 'src', 'assets.gen.ts'), 'utf8');
  for (const f of ['zayden-mark-small.svg']) {
    const kit = readFileSync(join(ROOT, '..', '..', 'web', 'kit', 'logo', f));
    assert.ok(gen.includes(kit.toString('base64')), f);
    assert.ok(gen.includes(createHash('sha256').update(kit).digest('hex')));
  }
  assert.deepEqual(Object.keys(w.ELEMENTS), ['zayden-explain-button', 'zayden-answer-card', 'zayden-token-card', 'zayden-presign-card', 'zayden-holder-map', 'zayden-chart']);
});

test('live chart: the frame address holds only checked values, and carries the line unless it is turned off', () => {
  const PEED = 'CBzRmZti7kHpVKLqH8qzJPtoZQ5tGfhn9e1GRi92deep', USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
  assert.equal(w.chartFrameUrl({ chain: 'solana', token: PEED }), `https://askzayden.xyz/embed/chart/solana/${PEED}?theme=dark&by=1`);
  assert.equal(w.chartFrameUrl({ chain: 'base', token: USDC, period: '1h', theme: 'auto', attribution: 'off' }), `https://askzayden.xyz/embed/chart/base/${USDC}?period=1h&theme=auto`);
  assert.equal(w.chartFrameUrl({ chain: 'base', token: USDC, period: '9m', theme: '"><script>' }), `https://askzayden.xyz/embed/chart/base/${USDC}?theme=dark&by=1`, 'a period or theme we do not know is left out');
  for (const bad of [{ chain: 'base' }, { token: USDC }, { chain: 'Base', token: USDC }, { chain: 'base', token: '"><img src=x>' }, { chain: 'base/../x', token: USDC }, { chain: 'base', token: `${USDC}?x=1` }, {}]) assert.equal(w.chartFrameUrl(bad), null, JSON.stringify(bad));
  assert.equal(w.CHART_BY, 'Chart by Zayden, trades via RouterHouse');
  assert.deepEqual([w.chartHeight({ zaydenChart: 'height', height: 731.2 }), w.chartHeight({ zaydenChart: 'height', height: 9 }), w.chartHeight({ zaydenChart: 'height', height: 99999 })], [731, 200, 1600]);
  for (const not of [null, 'height', { height: 500 }, { zaydenChart: 'height', height: 'x' }, { zaydenChart: 'other', height: 500 }]) assert.equal(w.chartHeight(not), null);
  const src = readFileSync(join(ROOT, 'src', 'elements.ts'), 'utf8');
  assert.match(src, /e\.source === this\.frame\.contentWindow && e\.origin === SITE/, 'only the chart\'s own frame may set the height');
  assert.doesNotMatch(src.slice(src.indexOf('class ZaydenChart')), /postMessage\(|localStorage|document\.cookie|fetch\(/, 'the element sends nothing, keeps nothing and reads no data itself');
  assert.equal(w.VERSION, JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version);
});

test('hosted script: the SRI file matches the bytes, under the size budget, API text never goes through innerHTML', () => {
  const buf = readFileSync(join(ROOT, 'dist', 'zayden-widget.js'));
  const sri = JSON.parse(readFileSync(join(ROOT, 'dist', 'zayden-widget.sri.json'), 'utf8'));
  assert.equal(sri.integrity, `sha384-${createHash('sha384').update(buf).digest('base64')}`); assert.equal(sri.bytes, buf.length);
  assert.equal(sri.version, JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version);
  assert.ok(buf.length < 60 * 1024, `hosted script is ${buf.length} bytes; the budget is 60 KB`);
  const src = readFileSync(join(ROOT, 'src', 'elements.ts'), 'utf8');
  assert.equal(src.match(/innerHTML/g).length, 1, 'innerHTML is used once, for our own icon data');
  assert.doesNotMatch(buf.toString(), /Gully AI|gullyai\.xyz/i);
});
