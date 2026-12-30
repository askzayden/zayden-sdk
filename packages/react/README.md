<!-- org-header: generated; do not edit by hand -->
<a href="https://askzayden.xyz/"><img src="https://raw.githubusercontent.com/askzayden/.github/main/profile/assets/banner-dark.png" alt="Zayden. Know what you sign before you sign it." width="100%"></a>

<p align="center"><b>Zayden for React: ExplainButton, AnswerCard, TokenCard, PreSignCard and HolderMapPanel. Read only.</b></p>
<p align="center"><a href="https://askzayden.xyz/">Website</a> · <a href="https://docs.askzayden.xyz/">Docs</a> · <a href="https://status.gullylabs.xyz/">Status</a> · <a href="https://x.com/askzayden">X</a> · <a href="https://t.me/askzayden">Telegram</a> · <a href="https://github.com/askzayden">GitHub</a></p>
<p align="center"><code>@askzayden/react</code> · <code>MIT</code></p>
<!-- /org-header -->
<!-- npm-readme: generated; do not edit by hand -->

## Install

```sh
npm install @askzayden/react
```

## Quickstart

```tsx
import { AnswerCard, ExplainButton, LiveChart, TokenCard } from '@askzayden/react'

<ExplainButton input={txHash} />
<AnswerCard input={address} chainId={8453} />
<TokenCard token={token} chainId={8453} />
<LiveChart chain="solana" token={mint} />
```

Privacy: https://askzayden.xyz/privacy

## What you can do

- The five Zayden elements as React components
- Works in Next.js client components
- Your colours through `--zayden-*` CSS variables, dark by default
- Nothing here signs or moves funds

Docs: [docs.askzayden.xyz/widgets](https://docs.askzayden.xyz/widgets/)

<!-- /npm-readme -->

<details>
<summary>Full reference</summary>

**Zayden** explains anything onchain in plain words before you sign. React components for it: an Explain button, an
answer card, a token card, a check-before-you-sign card and a holders panel. Read-only: nothing here signs or moves
funds.

- Docs: https://docs.askzayden.xyz/widgets/

## Install

```bash
npm install @askzayden/react
```

## Quickstart

```tsx
import { AnswerCard, ExplainButton, HolderMapPanel, LiveChart, PreSignCard, TokenCard } from '@askzayden/react';

<ExplainButton input={txHash} />
<AnswerCard input={address} chainId={8453} />
<TokenCard token={token} chainId={8453} />
<PreSignCard tx={pendingTx /* { chainId, from, to, data, value } or null */} onResult={(r) => setLevel(r.level)} />
<HolderMapPanel token={token} chain="base" />   {/* says so when a map could not be read */}
<LiveChart chain="solana" token={mint} />        {/* from 0.2.0; launch-curve coins too */}
```

`LiveChart` takes `chain`, `token`, `period`, `theme` and `attribution`. It shows the line "Chart by Zayden, trades via RouterHouse"; `attribution={false}` hides it; sites that agreed to carry it leave it on. Details: `@askzayden/widget`, "Live chart".

Works with Next.js (client components; the server prints the tag and it fills in the browser).

## Your brand

```tsx
<TokenCard token={token} chainId={8453} theme="light" attribution={false}
  style={{ '--zayden-accent': '#ff5a1f', '--zayden-radius': '4px', '--zayden-font': 'inherit' }} />
```

All variables: see `@askzayden/widget`. Dark is the default theme.

## Your own API route

```tsx
import { configureZayden } from '@askzayden/react';
configureZayden({ baseUrl: '/api/zayden' }); // the proxy from @askzayden/sdk, with your key on the server
```

Stories for every component are in `stories/` of the source repository.

MIT licence. Zayden is built by Gully Labs. https://askzayden.xyz

</details>
