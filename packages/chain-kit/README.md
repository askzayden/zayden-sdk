<!-- org-header: generated; do not edit by hand -->
<a href="https://askzayden.xyz/"><img src="https://raw.githubusercontent.com/askzayden/.github/main/profile/assets/banner-dark.png" alt="Zayden. Know what you sign before you sign it." width="100%"></a>

<p align="center"><b>Add your chain to Zayden: one adapter file, a validator and the checks a chain must pass before it is listed.</b></p>
<p align="center"><a href="https://askzayden.xyz/">Website</a> · <a href="https://docs.askzayden.xyz/">Docs</a> · <a href="https://status.gullylabs.xyz/">Status</a> · <a href="https://x.com/askzayden">X</a> · <a href="https://t.me/askzayden">Telegram</a> · <a href="https://github.com/askzayden">GitHub</a></p>
<p align="center"><code>@askzayden/chain-kit</code> · <code>MIT</code></p>
<!-- /org-header -->
<!-- npm-readme: generated; do not edit by hand -->

## Install

```sh
npm install @askzayden/chain-kit
```

## Quickstart

```sh
npx zayden-chain init > my-chain.json     # a starter file
npx zayden-chain validate my-chain.json   # check the file, no network
npx zayden-chain test my-chain.json       # the listing checks, against your RPC and explorer
npx zayden-chain --version
```

## What you can do

- The adapter file format as a JSON Schema, with a validator
- The listing checks: RPC, newest block, decode, dry run, token read, holders
- An Explain button script for Blockscout and Gully Explorer

Docs: [docs.askzayden.xyz/chains](https://docs.askzayden.xyz/chains/)

<!-- /npm-readme -->

<details>
<summary>Full reference</summary>

**Zayden** explains anything onchain in plain words before you sign. This kit adds Zayden to your chain: one adapter
file, a validator, and the checks a chain must pass before it is listed.

- Docs: https://docs.askzayden.xyz/chains/
- Fill in the form instead: https://docs.askzayden.xyz/request-chain/

## Quickstart

```bash
npx @askzayden/chain-kit init > my-chain.json     # a starter file (the Morion Testnet adapter)
npx @askzayden/chain-kit validate my-chain.json   # check the file, no network
npx @askzayden/chain-kit test my-chain.json       # run the listing checks against your RPC and explorer
npx @askzayden/chain-kit submit my-chain.json     # where to send the finished file
```

## What your chain must provide

| In the file | What |
|---|---|
| `chainId`, `key`, `name`, `testnet` | Who the chain is |
| `nativeToken` | Name, symbol, decimals |
| `rpc` | One to five public https endpoints (no private keys in the address) |
| `explorer` | `blockscout`, `etherscan`, `gully` (Gully Explorer) or `other`, with its address |
| `tokenList` | The tokens people use, with symbol and decimals |
| `knownContracts` | Contracts worth naming in answers: bridges, routers, system contracts |
| `samples` | One real successful transaction and one real token, for the checks |
| `siteOrigins`, `mark`, `contact` | Sites that will call Zayden from a browser, your official mark and its hash, who to reach |

## The checks

`test` talks to the chain itself. Required: the RPC answers for the chain id; the newest block is recent; a
transaction reads with its events (decode); a call can be dry-run (simulate); a token reads and matches the token
list; holders can be read (explorer API or chain logs); the explorer opens; known contracts have code. Traces are
optional and reported as a note.

## Explain button for your explorer

`explorer/zayden-explorer-explain.js` adds an Explain button to transaction, address and token pages of Blockscout,
Gully Explorer or any explorer with the same page addresses. The pinned script tag is on
https://docs.askzayden.xyz/explorers/.

MIT licence. Zayden is built by Gully Labs. https://askzayden.xyz

</details>
