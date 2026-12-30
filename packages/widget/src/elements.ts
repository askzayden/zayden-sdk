// Zayden custom elements. Each one reads the public API through @askzayden/sdk and draws inside its own shadow root.
// Text from the API is always set as text, never as HTML.
import { createZayden, type Zayden, type ExplainResult, type HolderMap, type PreSignInput, type TokenProfile } from '@askzayden/sdk';
import { ICONS, MARK_ON_DARK, MARK_ON_LIGHT, type IconName } from './assets.gen.js';
import { CSS } from './styles.js';
import { ago, answerView, chainMarkUrl, chartFrameUrl, chartHeight, errorText, holderView, preSignView, short, sparkOf, SITE, type AnswerView } from './model.js';

type Child = Node | string | null | undefined | false;
type Attrs = { [k: string]: string | number | boolean | null | undefined | ((e: Event) => void) };
const SVG = 'http://www.w3.org/2000/svg';

export function h(tag: string, attrs: Attrs = {}, ...kids: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.replace(/^on/, ''), v);
    else if (k === 'style') el.style.cssText = String(v); // through the CSSOM, so a strict Content-Security-Policy on the host page allows it
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c) el.append(c);
  return el;
}
export function icon(name: IconName, cls = ''): SVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', `i ${cls}`.trim()); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONS[name]; // our own constant icon data, never API text
  return s;
}
const ext = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text, icon('external-link'));

let shared: Zayden | null = null;
let sheet: CSSStyleSheet | null = null;
const defaults: { baseUrl?: string; client?: Zayden } = {};
/** Set the API base (your own proxy) or a ready client for every Zayden element on the page. */
export function configure(o: { baseUrl?: string; client?: Zayden }): void { Object.assign(defaults, o); shared = null; }

const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

export abstract class ZaydenElement<T> extends Base {
  static observedAttributes = ['input', 'chain-id', 'token', 'chain', 'base-url', 'theme', 'label', 'mode', 'size', 'attribution'];
  /** A client of your own (for example one with a proxy base URL). */
  client: Zayden | null = null;
  protected root!: ShadowRoot;
  protected body!: HTMLElement;
  private run = 0;
  private ac: AbortController | null = null;
  protected data: T | null = null;

  connectedCallback(): void {
    if (!this.root) {
      this.root = this.attachShadow({ mode: 'open' });
      if (typeof CSSStyleSheet !== 'undefined' && 'adoptedStyleSheets' in this.root) {
        if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); }
        this.root.adoptedStyleSheets = [sheet];
      } else this.root.append(h('style', {}, CSS));
      this.body = h('div', { part: 'body' });
      this.root.append(this.body);
    }
    if (!this.hasAttribute('theme')) this.setAttribute('theme', 'dark');
    this.refresh();
  }
  disconnectedCallback(): void { this.ac?.abort(); }
  attributeChangedCallback(name: string, a: string | null, b: string | null): void { if (this.root && a !== b && name !== 'theme') this.refresh(); }

  protected get api(): Zayden {
    if (this.client) return this.client;
    const base = this.getAttribute('base-url');
    if (base) return createZayden({ baseUrl: base });
    return defaults.client ?? (shared ??= createZayden({ baseUrl: defaults.baseUrl }));
  }
  protected get light(): boolean { const t = this.getAttribute('theme'); return t === 'light' || (t === 'auto' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches); }
  protected get chainId(): number | string | undefined { const c = this.getAttribute('chain-id') ?? this.getAttribute('chain'); return c == null || c === '' ? undefined : /^\d+$/.test(c) ? Number(c) : c; }

  /** True when there is enough input to call the API. */
  protected abstract ready(): boolean;
  protected abstract load(signal: AbortSignal): Promise<T>;
  protected abstract view(data: T): Node;
  protected hint(): string { return 'Nothing to look up yet.'; }
  protected auto(): boolean { return true; }

  /** Look the input up again. */
  refresh(): void {
    if (!this.root || !this.auto()) return;
    void this.fetchNow();
  }
  protected async fetchNow(): Promise<void> {
    this.ac?.abort();
    if (!this.ready()) { this.paint(this.emptyState(this.hint())); return; }
    const ac = (this.ac = new AbortController()); const run = ++this.run;
    this.paint(this.skeleton()); this.body.setAttribute('aria-busy', 'true');
    try {
      const data = await this.load(ac.signal);
      if (run !== this.run) return;
      this.data = data; this.body.removeAttribute('aria-busy');
      this.paint(this.view(data));
      this.dispatchEvent(new CustomEvent('zayden:result', { detail: data, bubbles: true, composed: true }));
    } catch (e) {
      if (run !== this.run || ac.signal.aborted) return;
      this.body.removeAttribute('aria-busy');
      const t = errorText(e);
      this.paint(h('div', { class: 'card', role: 'alert' }, h('div', { class: 'pad' },
        h('div', { class: 'empty' }, icon(t.soon ? 'rotate-ccw-clock' : 'circle-question-mark', 'lg'), h('span', {}, t.text)),
        t.retry && h('p', { style: 'margin:10px 0 0' }, h('button', { class: 'btn sm', type: 'button', onclick: () => void this.fetchNow() }, icon('rotate-ccw-clock'), 'Try again'))), this.footer()));
      this.dispatchEvent(new CustomEvent('zayden:error', { detail: e, bubbles: true, composed: true }));
    }
  }
  protected paint(n: Node): void { this.body.replaceChildren(n); }
  protected skeleton(): Node {
    return h('div', { class: 'card', role: 'status', 'aria-label': 'Reading the chain' }, h('div', { class: 'pad' }, h('div', { class: 'sk w40' }), h('div', { class: 'sk h' }), h('div', { class: 'sk' }), h('div', { class: 'sk w70' })));
  }
  protected emptyState(text: string): Node {
    return h('div', { class: 'card' }, h('div', { class: 'pad empty' }, icon('scan-search', 'lg pulse'), h('span', {}, text)));
  }
  protected mark(): HTMLElement { return h('img', { src: this.light ? MARK_ON_LIGHT : MARK_ON_DARK, alt: '', width: 16, height: 16 }); }
  protected footer(asOf?: string, open?: string | null): HTMLElement {
    const f = h('div', { class: 'foot' });
    if (this.getAttribute('attribution') !== 'off') f.append(this.mark(), h('a', { href: SITE, target: '_blank', rel: 'noopener noreferrer' }, 'Explained by Zayden'));
    if (asOf) f.append(h('span', { title: asOf }, `Read ${ago(asOf)}`));
    if (open) f.append(h('span', { class: 'sp' }), ext(open, 'Full answer'));
    return f;
  }
  protected chainTag(c: { key: string; name: string } | null): Node | null {
    if (!c) return null;
    const img = h('img', { src: chainMarkUrl(c.key), alt: '', width: 16, height: 16, loading: 'lazy' }) as HTMLImageElement;
    // an unknown chain or a blocked image falls back to the Zayden mark, never to letters or an empty box
    img.addEventListener('error', () => { img.src = this.light ? MARK_ON_LIGHT : MARK_ON_DARK; }, { once: true });
    return h('span', { class: 'chain' }, img, c.name);
  }

  protected answer(v: AnswerView, o: { action?: string; factsShown?: number } = {}): HTMLElement {
    const shown = o.factsShown ?? 4;
    const facts = h('dl');
    v.facts.forEach((f, i) => {
      const dt = h('dt', {}, f.label); const dd = h('dd', { class: f.unavailable ? 'na' : '', title: f.note ?? undefined }, f.value);
      if (i >= shown) { dt.hidden = true; dd.hidden = true; }
      facts.append(dt, dd);
    });
    const more = v.facts.length > shown && h('button', { class: 'more', type: 'button', 'aria-expanded': 'false', onclick: (e: Event) => {
      const b = e.currentTarget as HTMLElement; const open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open));
      [...facts.children].forEach((c, i) => { if (i >= shown * 2) (c as HTMLElement).hidden = !open; });
      b.firstChild!.textContent = open ? 'Fewer checks' : `All ${v.facts.length} checks`;
    } }, `All ${v.facts.length} checks`, icon('chevron-down'));
    return h('div', { class: 'card', 'data-level': v.level },
      h('div', { class: 'pad' },
        h('div', { class: 'row' }, h('span', { class: 'chip', 'data-level': v.level }, icon(v.level === 'high' || v.level === 'caution' ? 'triangle-exclamation-point' : v.level === 'none' ? 'check' : 'circle-question-mark'), v.chip), h('span', { class: 'sp' }), this.chainTag(v.chain),
          v.signed && (v.verifyUrl ? h('a', { href: v.verifyUrl, target: '_blank', rel: 'noopener noreferrer', title: 'This answer is signed. Open its record.' }, icon('badge-check'), 'Signed') : h('span', { class: 'chain' }, icon('badge-check'), 'Signed'))),
        h('h3', {}, v.headline),
        o.action && h('p', { class: 'act' }, o.action),
        v.summary && h('p', {}, v.summary),
        v.findings.length > 0 && h('div', { class: 'lbl' }, icon('triangle-exclamation-point'), `Found (${v.findings.length})`),
        v.findings.length > 0 && h('ul', { class: 'find' }, ...v.findings.map((f) => h('li', { 'data-level': f.level === 'high' ? 'high' : f.level === 'caution' ? 'caution' : 'unknown' }, icon('triangle-exclamation-point'), h('div', {}, h('b', {}, f.title), f.detail && h('small', {}, f.detail))))),
        v.moves.length > 0 && h('div', { class: 'lbl' }, icon('arrow-right'), 'What moves'),
        v.moves.length > 0 && h('ul', { class: 'moves' }, ...v.moves.slice(0, 6).map((m) => h('li', {}, m))),
        v.facts.length > 0 && h('div', { class: 'lbl' }, icon('file-text'), 'Checked'),
        v.facts.length > 0 && facts, more,
        v.incomplete && h('div', { class: 'note' }, icon('circle-question-mark'), h('span', {}, 'Some checks could not run, so this is incomplete.'))),
      this.footer(v.asOf, v.openUrl));
  }
}

/** <zayden-answer-card input="0x…" chain-id="8453">: a transaction, address or token in plain words. */
export class ZaydenAnswerCard extends ZaydenElement<ExplainResult> {
  protected ready(): boolean { return !!this.getAttribute('input')?.trim(); }
  protected hint(): string { return 'Give a transaction hash or an address to explain.'; }
  protected load(signal: AbortSignal): Promise<ExplainResult> { return this.api.explain(this.getAttribute('input')!.trim(), { chainId: this.chainId, signal }); }
  protected view(r: ExplainResult): Node { return this.answer(answerView(r)); }
}

/** <zayden-token-card token="0x…" chain-id="8453">: the token checks and the last hour of transfers. */
export class ZaydenTokenCard extends ZaydenElement<TokenProfile> {
  protected ready(): boolean { return !!this.getAttribute('token')?.trim() && typeof this.chainId === 'number'; }
  protected hint(): string { return 'Give a token address and its chain id.'; }
  protected load(signal: AbortSignal): Promise<TokenProfile> { return this.api.tokenProfile({ chainId: this.chainId as number, token: this.getAttribute('token')!.trim() }, { signal }); }
  protected view(p: TokenProfile): Node {
    const card = this.answer(answerView(p.explain), { factsShown: 3 });
    const sp = sparkOf(p.activity);
    const pad = card.querySelector('.pad')!; const anchor = pad.querySelector('.lbl');
    const box = h('div', {}, h('div', { class: 'lbl' }, icon('activity'), 'Transfers, last hour', h('span', { class: 'sp' }), sp ? String(sp.total.toLocaleString('en-US')) : ''));
    if (!sp) box.append(h('p', {}, 'Transfers could not be read just now.'));
    else if (sp.empty) box.append(h('p', {}, 'No transfers in the last hour.'));
    else {
      const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('class', 'spark'); svg.setAttribute('viewBox', '0 0 240 48'); svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${sp.total} transfers in the last hour, at most ${sp.max} in one interval`);
      const pl = document.createElementNS(SVG, 'polyline'); pl.setAttribute('points', sp.points); svg.append(pl); box.append(svg);
    }
    if (p.symbol) pad.querySelector('h3')!.prepend(`${p.symbol} · `);
    pad.insertBefore(box, anchor);
    return card;
  }
}

/** <zayden-presign-card>: set `.tx` (or `.request`) before the wallet prompt. Read-only; it never signs. */
export class ZaydenPreSignCard extends ZaydenElement<ExplainResult> {
  private _in: PreSignInput | null = null;
  /** The transaction about to be sent: { chainId, to, data, from?, value? }. */
  set tx(v: PreSignInput | null) { this._in = v; this.refresh(); }
  get tx(): PreSignInput | null { return this._in; }
  /** A wallet request about to be signed: { chainId, request: { method, params }, origin? }. */
  set request(v: PreSignInput | null) { this._in = v; this.refresh(); }
  get request(): PreSignInput | null { return this._in; }
  protected ready(): boolean { return !!this._in; }
  protected hint(): string { return 'Waiting for a transaction to check.'; }
  protected async load(signal: AbortSignal): Promise<ExplainResult> { return (await this.api.checkBeforeSign(this._in!, { signal })).result; }
  protected view(r: ExplainResult): Node {
    const v = preSignView(r);
    const card = this.answer(v, { action: v.action, factsShown: 3 });
    card.setAttribute('data-tone', v.tone); card.setAttribute('role', v.tone === 'stop' ? 'alert' : 'status');
    return card;
  }
}

/** <zayden-holder-map token="0x…" chain="base">: top holders, shares and findings, with a link to the full map. */
export class ZaydenHolderMap extends ZaydenElement<HolderMap> {
  protected ready(): boolean { return !!this.getAttribute('token')?.trim() && this.chainId !== undefined; }
  protected hint(): string { return 'Give a token address and its chain.'; }
  protected load(signal: AbortSignal): Promise<HolderMap> { return this.api.holders({ chain: this.chainId!, token: this.getAttribute('token')!.trim() }, { signal }); }
  protected view(m: HolderMap): Node {
    const v = holderView(m);
    if (v.state !== 'ok') return h('div', { class: 'card' }, h('div', { class: 'pad empty' }, icon('list-tree', 'lg'), h('span', {}, v.state === 'not-token' ? 'This address is not a token.' : (v.reason ?? 'The holders could not be read just now.'))), this.footer(v.asOf));
    return h('div', { class: 'card' },
      h('div', { class: 'pad' },
        h('div', { class: 'row' }, h('span', { class: 'chip' }, icon('list-tree'), 'Holders'), h('span', { class: 'sp' }), this.chainTag({ key: m.chain.key, name: m.chain.name })),
        h('h3', {}, v.symbol ? `Who holds ${v.symbol}` : `Who holds ${short(m.token.address)}`),
        v.line && h('p', {}, v.line),
        h('div', { class: 'stats' }, ...v.stats.map((s) => h('div', {}, h('small', {}, s.label), h('b', {}, s.value)))),
        v.rows.length > 0 && h('ul', { class: 'bars' }, ...v.rows.map((r, i) => h('li', {}, h('span', { class: 'n', title: r.id }, r.name), h('span', { class: 'bar' }, h('i', { style: `width:${r.width}%;animation-delay:${i * 40}ms` })), h('span', { class: 'v' }, r.pctText)))),
        v.findings.length > 0 && h('ul', { class: 'find', style: 'margin-top:10px' }, ...v.findings.slice(0, 4).map((f) => h('li', { 'data-level': f.level === 'high' ? 'high' : f.level === 'caution' ? 'caution' : 'unknown' }, icon(f.level === 'ok' ? 'check' : 'triangle-exclamation-point'), h('div', {}, h('b', {}, f.text)))))),
      this.footer(v.asOf, v.fullUrl));
  }
}

/** <zayden-explain-button input="0x…" chain-id="8453">: a button that opens the answer in place (or `mode="link"`). */
export class ZaydenExplainButton extends ZaydenElement<ExplainResult> {
  private open = false;
  protected auto(): boolean { return false; }
  protected ready(): boolean { return !!this.getAttribute('input')?.trim(); }
  protected load(signal: AbortSignal): Promise<ExplainResult> { return this.api.explain(this.getAttribute('input')!.trim(), { chainId: this.chainId, signal }); }
  protected view(r: ExplainResult): Node { return this.answer(answerView(r)); }
  private pop!: HTMLElement;
  protected paint(n: Node): void { this.pop.replaceChildren(n); }
  connectedCallback(): void {
    super.connectedCallback();
    this.draw();
  }
  attributeChangedCallback(name: string, a: string | null, b: string | null): void { if (this.root && a !== b) { this.open = false; this.draw(); } }
  private draw(): void {
    const label = this.getAttribute('label') ?? 'Explain';
    const input = this.getAttribute('input')?.trim() ?? '';
    const size = this.getAttribute('size') === 'sm' ? ' sm' : '';
    if (this.getAttribute('mode') === 'link') {
      const c = this.getAttribute('chain') ?? this.getAttribute('chain-id') ?? '';
      const a = h('a', { class: `btn${size}`, href: `${SITE}/x/${c ? `${encodeURIComponent(c)}/` : ''}${encodeURIComponent(input)}`, target: '_blank', rel: 'noopener noreferrer' }, this.markLg(), label, icon('external-link'));
      this.body.replaceChildren(a);
      return;
    }
    this.pop = h('div', { class: 'pop', hidden: true, 'aria-live': 'polite' });
    const btn = h('button', { class: `btn${size}`, type: 'button', 'aria-expanded': 'false', onclick: () => {
      this.open = !this.open;
      btn.setAttribute('aria-expanded', String(this.open)); this.pop.hidden = !this.open;
      if (this.open && !this.pop.childNodes.length) void this.fetchNow();
    } }, this.markLg(), label, icon('chevron-down', 'chev'));
    if (!input) btn.setAttribute('disabled', '');
    this.body.replaceChildren(btn, this.pop);
  }
  private markLg(): HTMLElement { const m = this.mark(); m.setAttribute('width', '18'); m.setAttribute('height', '18'); return m; }
}

/**
 * Zayden's live chart: price candles from real trades, what happened in plain words, and for a coin on its launch curve how far the curve
 * is. It is the chart of askzayden.xyz/chart in a frame of its own, so nothing of it touches the page around it and nothing of the page
 * reaches it. It loads when a visitor gets near it, sets its own height, sets no cookie and keeps nothing about the visitor.
 * The candle data stays inside the frame: this element never hands it to the page.
 */
export class ZaydenChart extends Base {
  static observedAttributes = ['chain', 'token', 'period', 'theme', 'attribution'];
  private near = false;
  private watch: IntersectionObserver | null = null;
  private frame: HTMLIFrameElement | null = null;
  private hear = (e: MessageEvent): void => {
    const h2 = this.frame && e.source === this.frame.contentWindow && e.origin === SITE ? chartHeight(e.data) : null;
    if (h2 && this.frame) { this.frame.style.height = `${h2}px`; this.style.minHeight = `${h2}px`; }
  };
  connectedCallback(): void {
    if (this.watch) return;
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    this.style.display = 'block';
    addEventListener('message', this.hear);
    if (typeof IntersectionObserver === 'undefined') { this.near = true; this.draw(); return; }
    this.watch = new IntersectionObserver((seen) => { if (seen.some((x) => x.isIntersecting)) { this.near = true; this.watch?.disconnect(); this.draw(); } }, { rootMargin: '400px' });
    this.watch.observe(this);
    this.draw();
  }
  disconnectedCallback(): void { this.watch?.disconnect(); this.watch = null; removeEventListener('message', this.hear); }
  attributeChangedCallback(_n: string, a: string | null, b: string | null): void { if (this.shadowRoot && a !== b) this.draw(); }
  private draw(): void {
    const root = this.shadowRoot; if (!root) return;
    const src = chartFrameUrl({ chain: this.getAttribute('chain'), token: this.getAttribute('token'), period: this.getAttribute('period'), theme: this.getAttribute('theme'), attribution: this.getAttribute('attribution') });
    if (!src) { this.frame = null; this.style.minHeight = ''; root.replaceChildren(h('p', { part: 'body', style: 'margin:0;padding:16px;font:14px/1.4 system-ui,sans-serif;opacity:.8' }, 'This chart needs a chain and a token address.')); return; }
    if (!this.near) { this.style.minHeight = '560px'; return; } // the frame is made when a visitor gets near it
    if (this.frame && this.frame.src === src) return;
    const f = h('iframe', { src, title: 'Live chart by Zayden', referrerpolicy: 'strict-origin-when-cross-origin', allow: 'clipboard-write', loading: 'lazy', style: 'border:0;width:100%;height:560px;display:block;border-radius:16px;color-scheme:normal' }) as HTMLIFrameElement;
    this.frame = f; this.style.minHeight = '560px'; root.replaceChildren(f);
  }
}

export const ELEMENTS = {
  'zayden-explain-button': ZaydenExplainButton,
  'zayden-answer-card': ZaydenAnswerCard,
  'zayden-token-card': ZaydenTokenCard,
  'zayden-presign-card': ZaydenPreSignCard,
  'zayden-holder-map': ZaydenHolderMap,
  'zayden-chart': ZaydenChart,
} as const;

/** Register every Zayden element once. Does nothing on a server. */
export function defineZaydenElements(): void {
  if (typeof customElements === 'undefined') return;
  for (const [tag, cls] of Object.entries(ELEMENTS)) if (!customElements.get(tag)) customElements.define(tag, cls as unknown as CustomElementConstructor);
}
