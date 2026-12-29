export interface ChainAdapter {
  $schema?: string; key: string; name: string; chainId: number; family: 'evm'; testnet: boolean;
  nativeToken: { name: string; symbol: string; decimals: number };
  rpc: { url: string; archive?: boolean; note?: string }[];
  explorer: { type: 'blockscout' | 'etherscan' | 'gully' | 'other'; url: string; apiUrl?: string; txPath?: string; addressPath?: string };
  tokenList: { address: string; symbol: string; name?: string; decimals: number }[];
  knownContracts: { address: string; name: string; kind?: string }[];
  samples: { tx: string; token: string };
  mark?: { url: string; sha256: string };
  siteOrigins?: string[];
  contact: { name: string; email: string; url?: string };
}
export interface Problem { path: string; message: string }
export interface Check { id: string; title: string; required: boolean; status: 'pass' | 'fail' | 'info'; detail: string }
export interface SuiteResult { chain: string; chainId: number; passed: boolean; checks: Check[]; ranAt: string }
export function validateAdapter(adapter: unknown, schema: object): Problem[];
export function adapterFileText(adapter: ChainAdapter): string;
export function pullRequestUrl(adapter: ChainAdapter, repo?: string): string;
export function runSuite(adapter: ChainAdapter, options?: { fetch?: typeof fetch; now?: () => number }): Promise<SuiteResult>;
export function createRpc(urls: string[], fetchImpl?: typeof fetch, timeoutMs?: number): (method: string, params?: unknown[]) => Promise<unknown>;
export function abiString(hex: string): string;
