<!-- org-header: generated; do not edit by hand -->
<a href="https://askzayden.xyz/"><img src="https://raw.githubusercontent.com/askzayden/.github/main/profile/assets/banner-dark.png" alt="Zayden. Know what you sign before you sign it." width="100%"></a>

<p align="center"><b>The typed client for the Zayden API: plain-words explanations, checks before signing, docs answers with sources. Read only.</b></p>
<p align="center"><a href="https://askzayden.xyz/">Website</a> · <a href="https://docs.askzayden.xyz/">Docs</a> · <a href="https://status.gullylabs.xyz/">Status</a> · <a href="https://x.com/askzayden">X</a> · <a href="https://t.me/askzayden">Telegram</a> · <a href="https://github.com/askzayden">GitHub</a></p>
<p align="center"><code>@askzayden/sdk</code> · <code>MIT</code></p>
<!-- /org-header -->
<!-- npm-readme: generated; do not edit by hand -->

## Install

```sh
npm install @askzayden/sdk
```

## Quickstart

```ts
import { createZayden } from '@askzayden/sdk'

const zayden = createZayden() // or createZayden({ apiKey }) on a server

const answer = await zayden.explain('0x<transaction hash>')
console.log(answer.headline, answer.level, answer.levelText)

// before the wallet prompt
const check = await zayden.checkBeforeSign({ chainId: 8453, from, to, data, value })
if (check.verdict !== 'pass') stopAndShow(check.reasons) // fail or not_checked
```

Privacy: https://askzayden.xyz/privacy

## What you can do

- Explain a transaction, address or token in plain words
- Ask the docs and get answers with sources, streamed or whole
- Check an unsigned transaction: `pass`, `fail` or `not_checked`
- Check who signed an answer, and its public record (on the Morion test network today)
- Typed from the public OpenAPI file, no dependencies, ESM and CommonJS
- Never signs, sends or moves funds

Docs: [docs.askzayden.xyz/sdk](https://docs.askzayden.xyz/sdk/)

<!-- /npm-readme -->

<details>
<summary>Full reference</summary>

**Zayden** explains anything onchain in plain words before you sign. This is the typed client for the Zayden API:
transactions, addresses and tokens explained, checks before a wallet prompt, docs answers with sources, and checks of
signed answers. No dependencies. Read-only: it never signs and never moves funds.

- Docs: https://docs.askzayden.xyz/sdk/
- API host: `https://api.askzayden.xyz`
- Works with no key (public limits) or with an API key on your server.

## Install

```bash
npm install @askzayden/sdk
```

## Quickstart

```ts
import { createZayden, isZaydenError } from '@askzayden/sdk';

const zayden = createZayden(); // or createZayden({ apiKey: process.env.ZAYDEN_API_KEY }) on a server

// 1. Explain a transaction (all served chains are searched), an address or a token
const tx = await zayden.explain('0x<transaction hash>');
const token = await zayden.explain({ token: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', chainId: 8453 });
console.log(token.headline, token.level, token.levelText);

// 2. Check a transaction BEFORE the wallet prompt
const check = await zayden.checkBeforeSign({ chainId: 8453, from, to, data, value });
if (check.verdict !== 'pass') showWarning(check.reasons, check.high);   // fail or not_checked: stop the person first
if (!check.complete) showNote('Some checks could not run.');

// 3. A docs answer, streamed
for await (const ev of zayden.askStream('How do I accept payments with Tendra?')) {
  if (ev.type === 'delta') process.stdout.write(ev.text);
  if (ev.type === 'done') console.log(ev.answer.citations);
}
```

## What you can call

| Method | What it does | Status |
|---|---|---|
| `explain(input)` | A transaction hash, `{ address, chainId }`, `{ token, chainId }`, call data or a wallet request, in plain words | Live |
| `checkBeforeSign(tx or request, { policy })` | Pass, fail or not checked on a transaction or signing request that has not been sent, with the fee breakdown | Live |
| `token({ chainId, token })` | Price with its source, powers, a $20 sell test, fees and risks | Live |
| `tokenProfile({ chainId, token })` | The token read, the plain-words checks and the last hour of transfers in one call | Live |
| `ask(question)` / `askStream(question)` | An answer from the docs with numbered sources | Live |
| `chains()` | Chains Zayden reads, with live block heads | Live |
| `fees()` / `pricing()` / `status()` | Fee paths that are on, the price list, what is switched on | Live |
| `record()` / `verdict(id)` / `verifyVerdict(id, { rpcUrl })` | The public accuracy record and one signed verdict, checked against the anchor contract (test network today) | Live |
| `holders({ chain, token })` | The holder map of a token (`state` says when it could not be read) | Live |

A call to something marked Soon raises a `ZaydenError` whose `notOpenYet` is `true`.

## Levels

`level` is `high`, `caution`, `none` or `unknown`. `none` means "no known risks found by these checks" and is only
given when every check ran. It is not a promise about the item. When `checksComplete` is `false`, say so.

## Errors

Every failure is a `ZaydenError` with a stable `code`:

```ts
try { await zayden.explain(input); }
catch (e) {
  if (!isZaydenError(e)) throw e;
  if (e.code === 'rate_limited' || e.code === 'daily_limit') retryIn(e.retryAfterSec);
  else if (e.code === 'chain_not_served' || e.code === 'unknown_chain') pickAnotherChain();
  else show(e.message);
}
```

Codes: `bad_input`, `chain_required`, `chain_not_served`, `unknown_chain`, `not_found`, `not_switched_on`,
`rate_limited`, `daily_limit`, `origin_not_allowed`, `source_error`, `invalid_api_key`, `missing_api_key`, plus the
client's own `network_error`, `timeout`, `aborted`, `bad_response`.

## Calling from a browser

Never put an API key in a web page. Two ways to use Zayden on your site:

1. Mount the proxy on your server; the key stays there:

```ts
// app/api/zayden/[...path]/route.ts (Next.js)
import { createProxyHandler } from '@askzayden/sdk';
const handler = createProxyHandler({ apiKey: process.env.ZAYDEN_API_KEY, prefix: '/api/zayden' });
export { handler as GET, handler as POST };
```

```ts
const zayden = createZayden({ baseUrl: '/api/zayden' });
```

2. Or ask for your site's origin to be listed (https://docs.askzayden.xyz/chains/), then call the API directly.

## Checking a signed answer

```ts
import { checkAttestation, typedData } from '@askzayden/sdk';
const r = await zayden.explain({ token, chainId: 8453 });
if (r.verdict?.attestation) {
  checkAttestation(r.verdict.attestation).digestMatches;   // the signed fields were not changed
  // who signed: viem's verifyTypedData(typedData(r.verdict.attestation))
  const v = await zayden.verifyVerdict(r.verdict.id, { rpcUrl: 'https://rpc.railhaus.xyz/open/evm/7878787' });
  v.included; v.checkedBy; v.testnet; // anchors are on the Morion test network today
}
```

## Contract with the API

The client is generated from `openapi/zayden.public.json` (shipped in the package as `@askzayden/sdk/openapi.json`).
`npm run test:live` sends every operation to the live API and fails when a path or a field was renamed.

MIT licence. Zayden is built by Gully Labs. https://askzayden.xyz

</details>
