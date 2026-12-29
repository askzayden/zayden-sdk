<!-- org-header: generated; do not edit by hand -->
<a href="https://askzayden.xyz/"><img src="https://raw.githubusercontent.com/askzayden/.github/main/profile/assets/banner-dark.png" alt="Zayden. Know what you sign before you sign it." width="100%"></a>

<p align="center"><b>The Zayden MCP server: ask the docs and get plain-words explanations of onchain activity. Read only.</b></p>
<p align="center"><a href="https://askzayden.xyz/">Website</a> · <a href="https://docs.askzayden.xyz/">Docs</a> · <a href="https://status.gullylabs.xyz/">Status</a> · <a href="https://x.com/askzayden">X</a> · <a href="https://t.me/askzayden">Telegram</a> · <a href="https://github.com/askzayden">GitHub</a></p>
<p align="center"><code>@askzayden/mcp</code> · <code>MIT</code></p>
<!-- /org-header -->
<!-- npm-readme: generated; do not edit by hand -->

## Install

```sh
npx -y @askzayden/mcp
```

## Quickstart

```sh
# hosted, no install
claude mcp add --transport http zayden https://mcp.askzayden.xyz/mcp

# on your computer (Node 20+)
claude mcp add zayden -- npx -y @askzayden/mcp
```

Privacy: https://askzayden.xyz/privacy

## What you can do

- Ask the docs and get answers with sources
- Explain a transaction, contract or token in plain words
- Read addresses and transactions from chain
- Every tool is a read: nothing signs, sends or moves funds

Docs: [docs.askzayden.xyz/mcp](https://docs.askzayden.xyz/mcp/)

<!-- /npm-readme -->

<details>
<summary>Full reference</summary>

The MCP server of [Zayden](https://askzayden.xyz). It lets an AI assistant ask Zayden's docs, get a plain-words
explanation of a transaction or contract, and read addresses and transactions from chain. Every tool is a read. Nothing
signs, sends or moves funds, and no tool takes a wallet key.

- Hosted: `https://mcp.askzayden.xyz/mcp` (Streamable HTTP, no sign-in, no install)
- On your computer: `npx -y @askzayden/mcp` (stdio, Node 20 or newer)
- Docs: https://docs.askzayden.xyz/mcp/

## Tools

| Tool | What it returns |
|---|---|
| `zayden_ask` | An answer from the public docs, with numbered sources and links. Says so when the docs do not cover the question. |
| `zayden_explain` | What a transaction, contract, token or call data does: facts read from chain with sources, findings, a short summary. Never a safety verdict. |
| `zayden_token_profile` | A token's price in USD with its source (or "unpriced"), who controls it, top holders, pool depth and a sell test: the round-trip cost of a $20 buy, or "could not sell". Lists what was not checked. |
| `zayden_check_before_sign` | For agents and wallets, before signing: `pass`, `fail` or `not_checked` against your policy, the reasons, the fee breakdown in USD and the plain-words card. `not_checked` is never a pass. |
| `zayden_read_chain` | Onchain facts about an address or a transaction, each with chain, block, block hash, provider and finality. No model involved. |
| `zayden_chains` | The chains Zayden reads, with the latest block of each and whether it can be read now. |
| `zayden_status` | Whether the model is answering, and which model. |

All seven carry `readOnlyHint: true` and `destructiveHint: false`.

## Set up

Hosted (Claude Code):

```sh
claude mcp add --transport http zayden https://mcp.askzayden.xyz/mcp
```

Hosted (Cursor `.cursor/mcp.json`, VS Code `.vscode/mcp.json` uses `"servers"` in place of `"mcpServers"`):

```json
{ "mcpServers": { "zayden": { "url": "https://mcp.askzayden.xyz/mcp" } } }
```

On your computer (Claude Desktop `claude_desktop_config.json`, Cursor, VS Code):

```json
{ "mcpServers": { "zayden": { "command": "npx", "args": ["-y", "@askzayden/mcp"] } } }
```

Environment, both optional: `ZAYDEN_API_KEY` (your Zayden API key; without it the free limits apply) and
`ZAYDEN_API_URL` (default `https://api.askzayden.xyz`).

## Limits

Free use is limited per minute and per day for each network address, the same limits as `api.askzayden.xyz`. Model
answers also stop for the day when Zayden's daily model budget is used up; `zayden_ask` then lists the matching doc
sections in place of a written answer. The hosted server adds its own limit on protocol calls per address and per key.
A tool that meets a limit says so and gives the wait time.

## Privacy Policy

https://askzayden.xyz/privacy

The server keeps nothing: no session, no cookie, no store. It does not log questions, inputs, answers, network
addresses or keys. A request log line holds the time, the protocol method, the tool name, the status and the duration.
Questions and inputs go to the Zayden API to be answered; the API's handling is described in the policy above. The
model runs at a hosting provider with written no-retention terms; `zayden_status` names it.

## Run your own copy

```sh
npx -y @askzayden/mcp --http --port 3334     # http://127.0.0.1:3334/mcp, this computer only
```

## Support

team@gullylabs.xyz. Help: https://askzayden.xyz/help

MIT licence. Made by Gully Labs.

</details>
