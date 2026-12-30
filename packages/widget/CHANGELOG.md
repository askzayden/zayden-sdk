# Changelog: @askzayden/widget

## 0.2.0 (2026-12-29)

- New element `zayden-chart`: Zayden's live chart (askzayden.xyz/chart) in a frame of its own. Attributes `chain`, `token`, `period`, `theme`.
- The chart now draws coins that are still on their launch curve (DEEP Curve on Solana first), from the curve's own trades, with the curve's progress as a labelled marker.
- It carries the line "Chart by Zayden, trades via RouterHouse". `attribution="off"` hides it; sites that agreed to carry it leave it on.
- The five other elements work as before.

## 0.1.2 (2026-12-29)

- README: install line, a short quickstart and what the package does, at the top.
- New Zayden logo in the elements.
- Built with `@askzayden/sdk` 0.1.1. The elements work as before.
- `repository` and `bugs` point at the public Zayden repository on GitHub (https://github.com/askzayden/.github); the old links went to a private one.

## 0.1.0 (2026-12-20)

- First version on npm.
