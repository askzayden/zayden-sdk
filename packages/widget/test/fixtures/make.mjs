// Test-only data in the documented API shapes (never shown on a live page). The explain fixtures are recorded live answers.
export const activity = {
  chain: { id: 8453, key: 'base', name: 'Base' }, address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', isContract: true,
  token: { symbol: 'USDC', decimals: 6, price: null, priceNote: 'no price source' },
  window: { fromBlock: 100, toBlock: 1900, blocks: 1800, shortened: false, blockTimeSec: 2, fromTime: '2026-12-20T12:00:00.000Z', toTime: '2026-12-20T13:00:00.000Z' },
  buckets: Array.from({ length: 24 }, (_, i) => ({ fromBlock: 100 + i * 75, events: 40 + ((i * 37) % 60), transfersIn: 10 + ((i * 13) % 25), transfersOut: 8 + ((i * 7) % 30), moved: 1000 + i })),
  totals: { events: 1500, transfersIn: 500, transfersOut: 480 }, capped: false, counterparties: [], recentTxs: [], source: 'eth_getLogs', asOf: '2026-12-20T13:00:00.000Z',
};
export const holders = {
  state: 'ok', chain: { key: 'base', id: 8453, name: 'Base', explorer: 'https://basescan.org' },
  token: { address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: 'TEST', name: 'Test token', decimals: 18 },
  holders: { count: 1234, shown: 6 },
  nodes: [['0x1111111111111111111111111111111111111111', 31.5, 'deployer'], ['0x2222222222222222222222222222222222222222', 12.25, 'wallet'], ['0x3333333333333333333333333333333333333333', 9.1, 'wallet'], ['0x4444444444444444444444444444444444444444', 4.02, 'contract'], ['0x5555555555555555555555555555555555555555', 0.75, 'wallet'], ['0x6666666666666666666666666666666666666666', null, 'wallet']]
    .map(([id, pct, kind], i) => ({ id, short: `${id.slice(0, 6)}…${id.slice(-4)}`, rank: i + 1, balance: 1000 - i, pct, kind, name: i === 3 ? 'Liquidity pool' : null, cluster: null, flags: i === 0 ? ['deployer'] : [], firstBlock: 1, valueUsd: null })),
  metrics: { holders: 1234, top1Pct: 31.5, top10Pct: 57.62, deployerPct: 31.5, largestCluster: null },
  findings: [{ id: 'top1', level: 'caution', text: 'One wallet holds 31.5% of the supply.' }],
  verdict: { level: 'caution', line: 'A few wallets hold most of this token.' }, asOf: '2026-12-20T13:00:00.000Z',
};
