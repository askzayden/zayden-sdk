// Pure view logic: what the cards say for a given API answer. No DOM here, so node tests cover every wording rule.
import type { Activity, ExplainResult, Finding, HolderMap } from '@askzayden/sdk';

export type Level = 'high' | 'caution' | 'none' | 'unknown';
export const SITE = 'https://askzayden.xyz';

// ---- the live chart ----
/** The line under the chart. A partner that shows RouterHouse's trades through this chart carries it. */
export const CHART_BY = 'Chart by Zayden, trades via RouterHouse';
export const CHART_PERIODS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;
export interface ChartInput { chain?: string | null; token?: string | null; period?: string | null; theme?: string | null; attribution?: string | null }
/**
 * The address of the chart's own frame on askzayden.xyz, or null when the chain or the token is not a plain one. Only checked values go
 * into it. The line CHART_BY is on (by=1) unless attribution is "off"; a site that agreed to carry it gets it from Zayden either way.
 */
export function chartFrameUrl(i: ChartInput): string | null {
  const chain = i.chain ?? '', token = i.token ?? '';
  if (!/^[a-z]{2,12}$/.test(chain) || !/^(0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/.test(token)) return null;
  const q = [(CHART_PERIODS as readonly string[]).includes(i.period ?? '') ? `period=${i.period}` : null, `theme=${i.theme === 'light' || i.theme === 'auto' ? i.theme : 'dark'}`, i.attribution === 'off' ? null : 'by=1'].filter(Boolean);
  return `${SITE}/embed/chart/${chain}/${token}?${q.join('&')}`;
}
/** The height the frame asks for, kept between 200 and 1,600 px; anything else from the frame is not a height. */
export const chartHeight = (data: unknown): number | null => { const d = data as { zaydenChart?: unknown; height?: unknown } | null; const n = Number(d?.height); return !d || d.zaydenChart !== 'height' || !Number.isFinite(n) ? null : Math.min(1600, Math.max(200, Math.round(n))); };

/** Chip text per level. "none" is never worded as a promise. */
export const LEVEL_LABEL: { [k in Level]: string } = { high: 'High risk found', caution: 'Needs a second look', none: 'No known risks found', unknown: 'Checks incomplete' };
export const levelOf = (l: string | null | undefined): Level => (l === 'high' || l === 'caution' || l === 'none' ? l : 'unknown');

export const short = (a: string | null | undefined): string => (!a ? '' : a.length > 18 ? `${a.slice(0, 8)}…${a.slice(-6)}` : a);
export function ago(iso: string | null | undefined, now = Date.now()): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return 'time not read';
  const s = Math.max(0, Math.round((now - t) / 1000));
  return s < 5 ? 'just now' : s < 60 ? `${s} s ago` : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(t).toISOString().slice(0, 10);
}
export const pct = (n: number | null | undefined): string => (n == null || !Number.isFinite(n) ? 'not read' : `${n >= 10 ? n.toFixed(1) : n.toFixed(2)}%`);
export const count = (n: number | null | undefined): string => (n == null ? 'not read' : n.toLocaleString('en-US'));

/** The [f1] style markers in a summary are citation ids for machines; people read the text without them. */
export const cleanSummary = (t: string): string => t.replace(/\s*\[(?:f|s)?\d+\]/g, '').replace(/\s+([.,;:])/g, '$1').trim();

export function explorerUrl(r: Pick<ExplainResult, 'chain' | 'subject' | 'kind'>): string | null {
  if (!r.chain?.key || !r.subject || !/^0x[0-9a-fA-F]{40,64}$/.test(r.subject)) return null;
  return `${SITE}/x/${r.chain.key}/${r.subject}`;
}
export const holdersUrl = (chainKey: string, token: string): string => `${SITE}/x/${encodeURIComponent(chainKey)}/${encodeURIComponent(token)}/holders`;
export const chainMarkUrl = (key: string): string => `${SITE}/assets/chains/${key === 'morion-testnet' ? 'morion.svg' : `${encodeURIComponent(key)}.svg`}`;

export interface AnswerView {
  level: Level; chip: string; levelText: string; headline: string; summary: string;
  chain: { key: string; name: string } | null;
  findings: Finding[];
  facts: { label: string; value: string; unavailable: boolean; note: string | null }[];
  moves: string[];
  incomplete: boolean;
  signed: boolean; verifyUrl: string | null;
  openUrl: string | null; asOf: string; disclaimer: string;
}

const ORDER: { [k: string]: number } = { high: 0, caution: 1, info: 2 };

export function answerView(r: ExplainResult): AnswerView {
  const level = levelOf(r.level);
  return {
    level, chip: LEVEL_LABEL[level], levelText: r.levelText, headline: r.headline, summary: cleanSummary(r.summary?.text ?? ''),
    chain: r.chain ? { key: r.chain.key, name: r.chain.name } : null,
    findings: [...r.findings].sort((a, b) => (ORDER[a.level] ?? 9) - (ORDER[b.level] ?? 9)),
    facts: r.facts.map((f) => ({ label: f.label, value: f.status === 'unavailable' ? 'Not checked' : (f.display ?? String(f.value ?? '')), unavailable: f.status === 'unavailable', note: f.note ?? null })),
    moves: r.flows.map((f) => (typeof f.display === 'string' && f.display ? f.display : [f.kind, short(f.from as string | null), '→', short(f.to as string | null)].filter(Boolean).join(' '))),
    incomplete: !r.checksComplete,
    signed: r.verdict?.signed === true, verifyUrl: typeof r.verdict?.verify === 'string' ? r.verdict.verify : null,
    openUrl: explorerUrl(r), asOf: r.asOf, disclaimer: r.disclaimer,
  };
}

/** What a wallet shows before the prompt. `tone` drives the frame; it is never "ok". */
export function preSignView(r: ExplainResult): AnswerView & { tone: 'stop' | 'look' | 'plain'; action: string } {
  const v = answerView(r);
  const tone = v.level === 'high' ? 'stop' : v.level === 'caution' || v.incomplete ? 'look' : 'plain';
  const action = tone === 'stop' ? 'Stop and read this before you sign.' : v.level === 'caution' ? 'Read this before you sign.' : v.incomplete ? 'Some checks could not run. Read what was checked.' : 'No known risks found by these checks. Check the details match what you expect.';
  return { ...v, tone, action };
}

export interface Spark { points: string; total: number; max: number; empty: boolean; from: string | null; to: string | null }
/** Transfers per bucket over the last hour, as SVG polyline points in a 240x48 box. */
export function sparkOf(a: Activity | null, w = 240, h = 48): Spark | null {
  if (!a || !a.buckets?.length) return null;
  const ys = a.buckets.map((b) => b.transfersIn + b.transfersOut);
  const max = Math.max(...ys); const total = ys.reduce((n, y) => n + y, 0);
  const step = ys.length > 1 ? w / (ys.length - 1) : 0;
  const points = ys.map((y, i) => `${(i * step).toFixed(1)},${(max ? h - 2 - (y / max) * (h - 4) : h - 2).toFixed(1)}`).join(' ');
  const win = a.window as { fromTime?: string; toTime?: string };
  return { points, total, max, empty: total === 0, from: win?.fromTime ?? null, to: win?.toTime ?? null };
}

export interface HolderView {
  state: 'ok' | 'unavailable' | 'not-token';
  reason: string | null; symbol: string | null;
  stats: { label: string; value: string }[];
  rows: { id: string; name: string; pct: number | null; pctText: string; width: number; flags: string[] }[];
  findings: { level: string; text: string }[];
  line: string | null; fullUrl: string; asOf: string;
}
export function holderView(m: HolderMap, max = 8): HolderView {
  const nodes = [...(m.nodes ?? [])].filter((n) => n.pct != null).sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0)).slice(0, max);
  const top = nodes[0]?.pct ?? 0;
  const k = (m.metrics ?? {}) as { holders?: number | null; top1Pct?: number | null; top10Pct?: number | null; deployerPct?: number | null };
  return {
    state: m.state, reason: m.reason ?? null, symbol: (m.token.symbol as string | null | undefined) ?? null,
    stats: [{ label: 'Holders', value: count(k.holders ?? m.holders?.count ?? null) }, { label: 'Top 10 hold', value: pct(k.top10Pct) }, { label: 'Largest holder', value: pct(k.top1Pct) }, { label: 'Deployer holds', value: pct(k.deployerPct) }],
    rows: nodes.map((n) => ({ id: n.id, name: (n.name as string | null) || short(n.id), pct: n.pct ?? null, pctText: pct(n.pct), width: top ? Math.max(2, Math.round(((n.pct ?? 0) / top) * 100)) : 2, flags: (n.flags as string[] | undefined) ?? [] })),
    findings: (m.findings ?? []).map((f) => ({ level: f.level, text: f.text })),
    line: (m.verdict?.line as string | undefined) ?? null,
    fullUrl: holdersUrl(m.chain.key, m.token.address), asOf: m.asOf,
  };
}

/** Plain words for a failed call. Never a stack trace, never a code alone. */
export function errorText(e: unknown): { text: string; soon: boolean; retry: boolean } {
  const x = (e ?? {}) as { code?: string; message?: string; notOpenYet?: boolean; retryable?: boolean; retryAfterSec?: number | null };
  if (x.notOpenYet) return { text: 'This is not switched on yet. Soon.', soon: true, retry: false };
  if (x.code === 'origin_not_allowed') return { text: 'This site is not set up to call Zayden yet. The site owner can list it at docs.askzayden.xyz/chains.', soon: false, retry: false };
  if (x.code === 'rate_limited' || x.code === 'daily_limit') return { text: x.message ?? 'Too many lookups just now.', soon: false, retry: x.code === 'rate_limited' };
  if (x.code === 'network_error' || x.code === 'timeout' || x.code === 'source_error' || x.code === 'busy') return { text: x.code === 'network_error' ? 'Zayden could not be reached. Check your connection and try again.' : (x.message ?? 'The chain could not be read just now. Try again in a minute.'), soon: false, retry: true };
  return { text: x.message ?? 'Something went wrong. Nothing was sent or signed.', soon: false, retry: false };
}
