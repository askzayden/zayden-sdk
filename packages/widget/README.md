<!-- org-header: generated; do not edit by hand -->
<a href="https://askzayden.xyz/"><img src="https://raw.githubusercontent.com/askzayden/.github/main/profile/assets/banner-dark.png" alt="Zayden. Know what you sign before you sign it." width="100%"></a>

<p align="center"><b>Zayden on any web page: an Explain button, an answer card, a token card, a check-before-you-sign card and a holders panel. Read only.</b></p>
<p align="center"><a href="https://askzayden.xyz/">Website</a> · <a href="https://docs.askzayden.xyz/">Docs</a> · <a href="https://status.gullylabs.xyz/">Status</a> · <a href="https://x.com/askzayden">X</a> · <a href="https://t.me/askzayden">Telegram</a> · <a href="https://github.com/askzayden">GitHub</a></p>
<p align="center"><code>@askzayden/widget</code> · <code>MIT</code></p>
<!-- /org-header -->
<!-- npm-readme: generated; do not edit by hand -->

## Install

```sh
npm install @askzayden/widget
```

## Quickstart

```js
import { defineZaydenElements } from '@askzayden/widget'
defineZaydenElements()

// then in your HTML:
// <zayden-explain-button input="0x<tx hash or address>" chain-id="8453"></zayden-explain-button>
// <zayden-answer-card input="0x<tx hash or address>" chain-id="8453"></zayden-answer-card>
// <zayden-token-card token="0x<token>" chain-id="8453"></zayden-token-card>
// <zayden-chart chain="solana" token="<mint>"></zayden-chart>
```

Privacy: https://askzayden.xyz/privacy

## What you can do

- Five custom elements that read the Zayden API and draw themselves
- One hosted script tag, pinned by its hash: the current tag is on the docs page
- Your colours through `--zayden-*` CSS variables, dark by default
- Nothing here signs or moves funds

Docs: [docs.askzayden.xyz/widgets](https://docs.askzayden.xyz/widgets/)

<!-- /npm-readme -->

<details>
<summary>Full reference</summary>

**Zayden** explains anything onchain in plain words before you sign. These are its building blocks for any web page:
five custom elements that read the Zayden API and draw themselves, and the live chart. No framework needed. Read-only: nothing here signs
or moves funds.

- Docs: https://docs.askzayden.xyz/widgets/
- React wrappers: `@askzayden/react`

## Install

```bash
npm install @askzayden/widget
```

```js
import { defineZaydenElements } from '@askzayden/widget';
defineZaydenElements();
```

Or one script tag, pinned by its hash (the current tag is on the docs page):

```html
<script src="https://cdn.jsdelivr.net/npm/@askzayden/widget@0.2.0/dist/zayden-widget.js" integrity="sha384-QTo74WNMhglw2bbkrPn2ia+u4KZ/PSpr6N8I1FjyoKXsvA1KiLZhhXwXxGN4rvIb" crossorigin="anonymous" defer></script>
```

## Elements

```html
<zayden-explain-button input="0x<tx hash or address>" chain-id="8453"></zayden-explain-button>
<zayden-answer-card input="0x<tx hash or address>" chain-id="8453"></zayden-answer-card>
<zayden-token-card token="0x<token>" chain-id="8453"></zayden-token-card>
<zayden-presign-card id="check"></zayden-presign-card>
<zayden-holder-map token="0x<token>" chain="base"></zayden-holder-map>
<zayden-chart chain="solana" token="<mint>" period="1h"></zayden-chart>
<script>
  // before the wallet prompt: nothing is signed or sent
  document.getElementById('check').tx = { chainId: 8453, from, to, data, value };
</script>
```

| Element | Shows | Status |
|---|---|---|
| `zayden-explain-button` | A button that opens the answer in place, or `mode="link"` to open Zayden Explorer | Live |
| `zayden-answer-card` | Level, headline, what was found, what moves, every check with its result | Live |
| `zayden-token-card` | The token checks plus the last hour of transfers as a chart | Live |
| `zayden-presign-card` | The same checks on a transaction that has not been sent | Live |
| `zayden-holder-map` | Top holders, shares and findings | Live (says so when a map could not be read) |
| `zayden-chart` | The live chart: candles from real trades, what happened in plain words, the latest trades | From 0.2.0. Pool coins: drawn while the newest trade is under 24 hours old. Launch-curve coins (DEEP Curve on Solana): drawn from the curve's own trades, however quiet |

Each of the first five fires `zayden:result` and `zayden:error`.

## Live chart

```html
<zayden-chart chain="solana" token="CBzRmZti7kHpVKLqH8qzJPtoZQ5tGfhn9e1GRi92deep" theme="dark"></zayden-chart>
```

| Attribute | Takes |
|---|---|
| `chain` | `base`, `robinhood`, `bnb`, `elysium`, `ethereum` or `solana` |
| `token` | The coin's contract address, or its mint on Solana |
| `period` | `1m`, `5m`, `15m`, `1h`, `4h` or `1d`. Left out: Zayden picks one with enough trades in it |
| `theme` | `dark` (default), `light` or `auto` |
| `attribution` | `off` hides the line "Chart by Zayden, trades via RouterHouse". Sites that agreed to carry the line leave it on |

- It is the chart of askzayden.xyz/chart in a frame of its own. It loads when a visitor gets near it, sets its own height, sets no cookie and keeps nothing about the visitor. No key.
- A coin on its launch curve shows the curve as a marker under the chart: its name and how far it is on the way to its pool, as read from the chain. Not read is said as "not read".
- What it says instead of a chart: "No trades yet" on a curve nobody traded on, "Unpriced" with the amount paid when no dollar price was read, "Catching up" when the trades read are not up to now, "Not read" when there was no answer.
- Candles and trades come from RouterHouse's reading of the chain. They stay inside the frame: the element does not hand them to your page, and they are not for copying, storing or passing on.
- With a Content Security Policy, allow `https://askzayden.xyz` in `frame-src`.

## Your brand

Dark by default; `theme="light"` or `theme="auto"`. Set any of these on the element or a parent:

```css
.my-app {
  --zayden-accent: #ff5a1f;   --zayden-accent-fg: #1a0a00;
  --zayden-bg: #101014;       --zayden-bg-raised: #18181f;
  --zayden-fg: #f4f4f6;       --zayden-muted: #a0a0ad;   --zayden-line: #2c2c36;
  --zayden-radius: 4px;       --zayden-font: inherit;    --zayden-mono: ui-monospace, monospace;
  --zayden-high: #ff7b7b;     --zayden-caution: #ffb547; --zayden-none: #a9c4c5;
}
```

`attribution="off"` hides the "Explained by Zayden" line. The level wording does not change: "No known risks found"
is never a promise about the item.

## Calling from your site

Browsers on your site can call Zayden once your origin is listed (https://docs.askzayden.xyz/chains/), or through
your own server with the proxy from `@askzayden/sdk`:

```js
import { configure } from '@askzayden/widget';
configure({ baseUrl: '/api/zayden' });
```

MIT licence. Icons: Lucide (ISC). Zayden is built by Gully Labs. https://askzayden.xyz

</details>
