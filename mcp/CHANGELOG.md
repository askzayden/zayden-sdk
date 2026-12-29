# Changelog

## 0.4.3 (2026-12-29)

- New tool `zayden_token_profile`: a token's price in USD with its source (or "unpriced"), who controls it, top holders, pool depth and a sell test.
- New tool `zayden_check_before_sign`: `pass`, `fail` or `not_checked` for an unsigned transaction or a wallet request, against the caller's policy, with the fee breakdown in USD. `not_checked` is never a pass.
- `repository` and `bugs` point at the public Zayden repository on GitHub (https://github.com/askzayden/.github); the old links went to a private one.
- Type declarations (`src/index.d.ts`): a TypeScript project that imports `@askzayden/mcp` no longer gets TS7016.

## 0.4.2 (2026-12-20)

- `zayden-mcp --help` and `--version` show the Zayden mark on a colour terminal, with the site, docs, status and support links. No mark and no colour codes with `NO_COLOR`, `TERM=dumb`, CI or on a pipe; `--version` stays one line.
- Replaces the 0.4.1 label for this change: 0.4.1 on npm was published before it and is unchanged.

## 0.4.1 (2026-12-20)

- Published to npm from tag `@askzayden/mcp@0.4.1`.
