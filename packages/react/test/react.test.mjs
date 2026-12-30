import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as z from '../dist/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = (c, p) => renderToStaticMarkup(createElement(c, p));

test('each component renders its custom element on the server, dark by default, with the inputs as attributes', () => {
  assert.equal(html(z.AnswerCard, { input: '0xabc', chainId: 8453 }), '<zayden-answer-card theme="dark" input="0xabc" chain-id="8453"></zayden-answer-card>');
  assert.equal(html(z.TokenCard, { token: '0xabc', chainId: 8453, theme: 'light' }), '<zayden-token-card theme="light" token="0xabc" chain-id="8453"></zayden-token-card>');
  assert.equal(html(z.ExplainButton, { input: '0xabc', mode: 'link', size: 'sm', label: 'Explain' }), '<zayden-explain-button theme="dark" input="0xabc" label="Explain" mode="link" size="sm"></zayden-explain-button>');
  assert.equal(html(z.HolderMapPanel, { token: '0xabc', chain: 'base', attribution: false, baseUrl: '/api/zayden' }), '<zayden-holder-map theme="dark" base-url="/api/zayden" attribution="off" token="0xabc" chain="base"></zayden-holder-map>');
  assert.equal(html(z.PreSignCard, { tx: null }), '<zayden-presign-card theme="dark"></zayden-presign-card>');
  assert.equal(html(z.LiveChart, { chain: 'solana', token: 'CBzRmZti7kHpVKLqH8qzJPtoZQ5tGfhn9e1GRi92deep' }), '<zayden-chart theme="dark" chain="solana" token="CBzRmZti7kHpVKLqH8qzJPtoZQ5tGfhn9e1GRi92deep"></zayden-chart>');
  assert.equal(html(z.LiveChart, { chain: 'base', token: '0xabc', period: '1h', theme: 'auto', attribution: false }), '<zayden-chart theme="auto" attribution="off" chain="base" token="0xabc" period="1h"></zayden-chart>');
});

test('a partner brand goes in as CSS variables', () => {
  assert.match(html(z.AnswerCard, { input: '0xabc', className: 'mine', style: { '--zayden-accent': '#ff5a1f' } }), /class="mine" style="--zayden-accent:#ff5a1f"/);
});

test('every exported component has a story; the build is marked as client code', () => {
  const stories = readFileSync(join(ROOT, 'stories', 'zayden.stories.tsx'), 'utf8');
  for (const name of ['ExplainButton', 'AnswerCard', 'TokenCard', 'PreSignCard', 'HolderMapPanel', 'LiveChart']) {
    assert.equal(typeof z[name], 'function'); assert.match(stories, new RegExp(`<${name}\\b`), `story for ${name}`);
  }
  assert.ok(readFileSync(join(ROOT, 'dist', 'index.js'), 'utf8').startsWith("'use client';"));
  assert.equal(typeof z.configureZayden, 'function');
});
