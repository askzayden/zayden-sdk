'use client';
// React components for Zayden. Each one renders the matching custom element from @askzayden/widget, so the look,
// the wording rules and the tests are the same everywhere. Server rendering prints the tag; it fills in the browser.
import { createElement, useEffect, useRef, type CSSProperties } from 'react';
import { configure, defineZaydenElements } from '@askzayden/widget';
import type { ExplainResult, HolderMap, PreSignInput, TokenProfile, Zayden } from '@askzayden/sdk';

export interface ZaydenCommonProps<T> {
  /** dark (default), light, or auto to follow the visitor's system. */
  theme?: 'dark' | 'light' | 'auto';
  /** Your own proxy route, e.g. "/api/zayden". Default: the public Zayden API. */
  baseUrl?: string;
  /** A ready client from createZayden(). */
  client?: Zayden;
  /** false hides the "Explained by Zayden" line. */
  attribution?: boolean;
  className?: string;
  /** Set --zayden-accent, --zayden-bg, --zayden-radius, --zayden-font and the rest here to match your brand. */
  style?: CSSProperties & { [k: `--zayden-${string}`]: string };
  onResult?: (data: T) => void;
  onError?: (error: unknown) => void;
}

function useZayden<T>(tag: string, attrs: { [k: string]: string | number | undefined }, p: ZaydenCommonProps<T>, props: { [k: string]: unknown } = {}) {
  const ref = useRef<HTMLElement | null>(null);
  const on = useRef(p); on.current = p;
  useEffect(() => { defineZaydenElements(); }, []);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ok = (e: Event) => on.current.onResult?.((e as CustomEvent<T>).detail);
    const bad = (e: Event) => on.current.onError?.((e as CustomEvent<unknown>).detail);
    el.addEventListener('zayden:result', ok); el.addEventListener('zayden:error', bad);
    return () => { el.removeEventListener('zayden:result', ok); el.removeEventListener('zayden:error', bad); };
  }, []);
  const values = Object.values(props);
  useEffect(() => {
    const el = ref.current as (HTMLElement & { [k: string]: unknown }) | null; if (!el) return;
    if (p.client) el.client = p.client;
    for (const [k, v] of Object.entries(props)) if (v !== undefined) el[k] = v;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.client, ...values]);
  const a: { [k: string]: unknown } = { ref, theme: p.theme ?? 'dark', class: p.className, style: p.style, 'base-url': p.baseUrl, attribution: p.attribution === false ? 'off' : undefined };
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== '') a[k] = String(v);
  return createElement(tag, a);
}

export interface ExplainButtonProps extends ZaydenCommonProps<ExplainResult> {
  /** A transaction hash or an address. */
  input: string;
  chainId?: number | string;
  label?: string;
  /** inline (default) opens the answer under the button; link opens Zayden Explorer in a new tab. */
  mode?: 'inline' | 'link';
  size?: 'md' | 'sm';
}
/** A button that explains a transaction or an address in place. */
export function ExplainButton(p: ExplainButtonProps) {
  return useZayden('zayden-explain-button', { input: p.input, 'chain-id': p.chainId, label: p.label, mode: p.mode === 'link' ? 'link' : undefined, size: p.size === 'sm' ? 'sm' : undefined }, p);
}

export interface AnswerCardProps extends ZaydenCommonProps<ExplainResult> { input: string; chainId?: number | string }
/** A transaction, an address or a token in plain words. */
export function AnswerCard(p: AnswerCardProps) { return useZayden('zayden-answer-card', { input: p.input, 'chain-id': p.chainId }, p); }

export interface TokenCardProps extends ZaydenCommonProps<TokenProfile> { token: string; chainId: number }
/** The token checks plus the last hour of transfers. */
export function TokenCard(p: TokenCardProps) { return useZayden('zayden-token-card', { token: p.token, 'chain-id': p.chainId }, p); }

export interface PreSignCardProps extends ZaydenCommonProps<ExplainResult> {
  /** The transaction about to be sent, or the wallet request about to be signed. null while there is none. */
  tx: PreSignInput | null;
}
/** Show this before the wallet prompt. It reads and explains; it never signs. */
export function PreSignCard(p: PreSignCardProps) {
  const key = p.tx ? JSON.stringify(p.tx) : '';
  const stable = useRef<{ key: string; tx: PreSignInput | null }>({ key: '', tx: null });
  if (stable.current.key !== key) stable.current = { key, tx: p.tx };
  return useZayden('zayden-presign-card', {}, p, { tx: stable.current.tx });
}

export interface HolderMapPanelProps extends ZaydenCommonProps<HolderMap> { token: string; chain: string | number }
/** Top holders, shares and findings of a token, with a link to the full holder map. */
export function HolderMapPanel(p: HolderMapPanelProps) { return useZayden('zayden-holder-map', { token: p.token, chain: p.chain }, p); }

export interface LiveChartProps {
  /** base, robinhood, bnb, elysium, ethereum or solana. */
  chain: string;
  /** The token's address on that chain. */
  token: string;
  /** The candle size the chart opens with. Left out: Zayden picks one with enough trades in it. */
  period?: '1m' | '5m' | '15m' | '1h' | '4h' | '1d';
  theme?: 'dark' | 'light' | 'auto';
  /** false hides the line "Chart by Zayden, trades via RouterHouse". A site that agreed to carry the line leaves it on. */
  attribution?: boolean;
  className?: string;
  style?: CSSProperties;
}
/** Zayden's live chart: candles from real trades, what happened in plain words, and a coin's launch curve as a labelled marker. */
export function LiveChart(p: LiveChartProps) {
  useEffect(() => { defineZaydenElements(); }, []);
  return createElement('zayden-chart', { theme: p.theme ?? 'dark', class: p.className, style: p.style, attribution: p.attribution === false ? 'off' : undefined, chain: p.chain, token: p.token, period: p.period });
}

/** Point every Zayden component at your own proxy or client. Call once, before rendering. */
export const configureZayden = configure;
export type { ExplainResult, HolderMap, PreSignInput, TokenProfile } from '@askzayden/sdk';
