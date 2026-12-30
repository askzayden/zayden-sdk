// Checks an adapter file against schema/chain-adapter.schema.json plus the rules a schema cannot say.
// Runs in Node and in the browser (the "Request your chain" page uses this same file). No dependencies.
/** @typedef {{ path: string, message: string }} Problem */

function walk(v, s, path, out) {
  const t = v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
  if ('const' in s && v !== s.const) return void out.push({ path, message: `must be ${JSON.stringify(s.const)}` });
  if (s.enum && !s.enum.includes(v)) return void out.push({ path, message: `must be one of: ${s.enum.join(', ')}` });
  if (s.type && s.type !== t && !(s.type === 'number' && t === 'integer')) return void out.push({ path, message: `must be ${s.type === 'array' ? 'a list' : s.type === 'object' ? 'an object' : `${s.type === "integer" ? "an" : "a"} ${s.type}`}${v === undefined ? ' (it is missing)' : ''}` });
  if (t === 'string' && v === '') return void out.push({ path, message: 'is empty' });
  if (t === 'string') {
    if (s.minLength && v.length < s.minLength) out.push({ path, message: `is too short (at least ${s.minLength} characters)` });
    if (s.maxLength && v.length > s.maxLength) out.push({ path, message: `is too long (at most ${s.maxLength} characters)` });
    if (s.pattern && !new RegExp(s.pattern).test(v)) out.push({ path, message: s.pattern === '^https://' ? 'must start with https://' : /\{40\}/.test(s.pattern) ? 'must be an address: 0x and 40 hex characters' : /\{64\}/.test(s.pattern) && s.pattern.startsWith('^0x') ? 'must be a transaction hash: 0x and 64 hex characters' : /@/.test(s.pattern) ? 'must be an email address' : /\{1,12\}/.test(s.pattern) ? 'must be 1 to 12 letters or digits' : /^\^\[a-z\]/.test(s.pattern) ? 'must be lower-case letters, digits and dashes, starting with a letter' : /\\\{(hash|address)\\\}/.test(s.pattern) ? 'must contain the placeholder in braces' : 'does not look right' });
  }
  if (t === 'integer') {
    if (s.minimum != null && v < s.minimum) out.push({ path, message: `must be ${s.minimum} or more` });
    if (s.maximum != null && v > s.maximum) out.push({ path, message: `must be ${s.maximum} or less` });
  }
  if (t === 'array') {
    if (s.minItems && v.length < s.minItems) out.push({ path, message: `needs at least ${s.minItems} entr${s.minItems === 1 ? 'y' : 'ies'}` });
    if (s.maxItems && v.length > s.maxItems) out.push({ path, message: `has more than ${s.maxItems} entries` });
    if (s.items) v.forEach((x, i) => walk(x, s.items, `${path}[${i}]`, out));
  }
  if (t === 'object') {
    for (const k of s.required ?? []) if (!(k in v)) out.push({ path: path ? `${path}.${k}` : k, message: 'is missing' });
    for (const [k, x] of Object.entries(v)) {
      const sub = s.properties?.[k];
      if (sub) walk(x, sub, path ? `${path}.${k}` : k, out);
      else if (s.additionalProperties === false) out.push({ path: path ? `${path}.${k}` : k, message: 'is not a field of the adapter' });
    }
  }
}

/**
 * @param {unknown} adapter the parsed JSON
 * @param {object} schema schema/chain-adapter.schema.json
 * @returns {Problem[]} empty when the file is valid
 */
export function validateAdapter(adapter, schema) {
  /** @type {Problem[]} */ const out = [];
  if (!adapter || typeof adapter !== 'object' || Array.isArray(adapter)) return [{ path: '', message: 'The file must be one JSON object.' }];
  walk(adapter, schema, '', out);
  if (out.length) return out;
  const a = /** @type {any} */ (adapter);
  const lower = (x) => x.toLowerCase();
  const dup = (list, what) => { const seen = new Set(); list.forEach((x, i) => { const k = lower(x.address); if (seen.has(k)) out.push({ path: `${what}[${i}].address`, message: 'is listed twice' }); seen.add(k); }); };
  dup(a.tokenList, 'tokenList'); dup(a.knownContracts, 'knownContracts');
  if (!a.tokenList.some((t) => lower(t.address) === lower(a.samples.token))) out.push({ path: 'samples.token', message: 'must be one of the tokens in tokenList' });
  if ((a.explorer.type === 'blockscout' || a.explorer.type === 'etherscan') && !a.explorer.apiUrl) out.push({ path: 'explorer.apiUrl', message: `is needed for a ${a.explorer.type} explorer` });
  if (/testnet|sepolia|devnet/i.test(`${a.key} ${a.name}`) && !a.testnet) out.push({ path: 'testnet', message: 'must be true: the name says this is a test network' });
  for (const [i, r] of a.rpc.entries()) if (/[?&/](api[-_]?key|key|token)=|\/v[23]\/[0-9a-f]{20,}/i.test(r.url)) out.push({ path: `rpc[${i}].url`, message: 'looks like it holds a private key. Give a public endpoint; this file is public.' });
  return out;
}

/** The adapter as the text of the file to commit (stable key order, two spaces). */
export function adapterFileText(adapter) { return `${JSON.stringify(adapter, null, 2)}\n`; }

/** A GitHub link that opens "create new file" with the adapter filled in; saving it there opens the pull request. */
export function pullRequestUrl(adapter, repo = 'askzayden/zayden-sdk') {
  const q = new URLSearchParams({ filename: `packages/chain-kit/chains/${adapter.key}.json`, value: adapterFileText(adapter), message: `Chain adapter: ${adapter.name} (${adapter.chainId})`, description: 'Made with the Zayden chain kit. `npx @askzayden/chain-kit test` passed on my machine: yes / no' });
  return `https://github.com/${repo}/new/main?${q}`;
}
