// Checking a signed Zayden answer yourself. Three independent checks, none of which trusts the Zayden API:
//   1. the digest: recomputed from the EIP-712 domain and message (a changed field changes it);
//   2. the answer text: its hash must be the answerHash that was signed;
//   3. inclusion: the Merkle proof must lead to the hour's root, and the anchor contract must confirm it on chain.
// The signature itself (who signed) needs secp256k1; `typedData()` gives the exact object for viem's
// verifyTypedData or ethers' verifyTypedData, so this package stays small.
import type { Attestation, Proof } from './generated.js';
import { concat, fromHex, keccak256, toHex, utf8, word } from './keccak.js';

export const DOMAIN_TYPE = 'EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)';
export const ANSWER_TYPE = 'ZaydenAnswer(bytes32 answerHash,bytes32 sourcesHash,bytes32 factsHash,bytes32 subjectHash,bytes32 modelHash,bytes32 questionCommit,uint64 issuedAt,bytes32 salt)';

const k = (b: Uint8Array) => keccak256(b);
const b32 = (h: string) => { const b = fromHex(h); if (b.length !== 32) throw new TypeError('expected 32 bytes'); return b; };

export function domainSeparator(d: Attestation['domain']): string {
  return toHex(k(concat(k(utf8(DOMAIN_TYPE)), k(utf8(d.name)), k(utf8(d.version)), word(d.chainId), concat(new Uint8Array(12), fromHex(d.verifyingContract)))));
}

/** The EIP-712 digest of an attestation, recomputed from its domain and message. */
export function attestationDigest(a: Pick<Attestation, 'domain' | 'message'>): string {
  const m = a.message;
  const struct = k(concat(k(utf8(ANSWER_TYPE)), b32(m.answerHash), b32(m.sourcesHash), b32(m.factsHash), b32(m.subjectHash), b32(m.modelHash), b32(m.questionCommit), word(m.issuedAt), b32(m.salt)));
  return toHex(k(concat(Uint8Array.of(0x19, 0x01), fromHex(domainSeparator(a.domain)), struct)));
}

/** The object to hand to viem `verifyTypedData` / ethers `verifyTypedData` to check the signer. */
export function typedData(a: Attestation) {
  return {
    domain: { ...a.domain, verifyingContract: a.domain.verifyingContract as `0x${string}` },
    types: { ZaydenAnswer: ANSWER_TYPE.slice('ZaydenAnswer('.length, -1).split(',').map((p) => { const [type, name] = p.split(' '); return { name: name!, type: type! }; }) },
    primaryType: 'ZaydenAnswer' as const,
    message: { ...a.message, issuedAt: BigInt(a.message.issuedAt) },
    signature: a.signature as `0x${string}`,
    address: a.signer as `0x${string}`,
  };
}

export interface AttestationCheck {
  /** The digest recomputed here equals the one in the attestation. */
  digestMatches: boolean;
  /** The text you hold hashes to the signed answerHash. null when no text was given. */
  answerMatches: boolean | null;
  digest: string;
  signer: string;
  /** Always false here: check the signature with `typedData()` and a secp256k1 library. */
  signatureChecked: false;
}

export function checkAttestation(a: Attestation, o: { answer?: string } = {}): AttestationCheck {
  const digest = attestationDigest(a);
  return {
    digestMatches: digest === a.digest.toLowerCase(),
    answerMatches: o.answer === undefined ? null : toHex(k(utf8(o.answer))) === a.message.answerHash.toLowerCase(),
    digest, signer: a.signer, signatureChecked: false,
  };
}

const leaf = (digest: string) => toHex(k(concat(Uint8Array.of(0), b32(digest))));
const node = (a: string, b: string) => { const [lo, hi] = a < b ? [a, b] : [b, a]; return toHex(k(concat(Uint8Array.of(1), b32(lo), b32(hi)))); };

/** The Merkle root a proof leads to (sorted pairs, leaf prefix 0x00, node prefix 0x01). */
export function rootFromProof(digest: string, proof: readonly string[]): string {
  return proof.reduce((acc, p) => node(acc, p.toLowerCase()), leaf(digest.toLowerCase()));
}

/** Call data of ZaydenAnchors.verifyInclusion(uint256 index, bytes32 digest, bytes32[] proof). */
export function inclusionCalldata(index: number, digest: string, proof: readonly string[]): string {
  const sel = toHex(k(utf8('verifyInclusion(uint256,bytes32,bytes32[])'))).slice(0, 10);
  return sel + [word(index), b32(digest), word(96), word(proof.length), ...proof.map(b32)].map((b) => toHex(b).slice(2)).join('');
}

export interface InclusionCheck {
  /** The proof leads to the root the API reported. */
  rootMatches: boolean | null;
  /** The anchor contract's own answer, read through YOUR rpcUrl. null when not asked or not anchored yet. */
  onChain: boolean | null;
  note: string | null;
}

/** Check a proof locally and, with an RPC URL of the anchor chain, against the anchor contract. */
export async function checkInclusion(p: Proof, o: { anchors?: string | null; rpcUrl?: string; fetch?: typeof fetch } = {}): Promise<InclusionCheck> {
  if (!p.closed || !p.proof || !p.root) return { rootMatches: null, onChain: null, note: 'its hour is still open: no proof yet' };
  const rootMatches = rootFromProof(p.digest, p.proof) === p.root.toLowerCase();
  if (!o.rpcUrl || !o.anchors) return { rootMatches, onChain: null, note: 'no rpcUrl given: the chain was not asked' };
  if (!p.anchored || p.anchorIndex == null) return { rootMatches, onChain: null, note: 'not anchored yet' };
  const r = await (o.fetch ?? fetch)(o.rpcUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: o.anchors, data: inclusionCalldata(p.anchorIndex, p.digest, p.proof) }, 'latest'] }) });
  const j = (await r.json()) as { result?: string; error?: unknown };
  if (typeof j.result !== 'string' || j.error) return { rootMatches, onChain: null, note: 'the chain did not answer' };
  return { rootMatches, onChain: BigInt(j.result) === 1n, note: null };
}
