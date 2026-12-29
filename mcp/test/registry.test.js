// server.json is what the official MCP Registry publishes. It must fit the registry's own schema (a copy of
// https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json is kept in fixtures), agree with
// package.json, and name the hosted endpoint. A small validator covers the schema keywords that file uses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { VERSION, TOOLS } from '../src/index.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (p) => JSON.parse(readFileSync(join(HERE, '..', p), 'utf8'));
const pkg = read('package.json');
const server = read('server.json');
const schema = read('test/fixtures/server.schema.2025-12-11.json');

function validate(node, value, path, errs) {
  if (node.$ref) node = schema.definitions[node.$ref.split('/').pop()];
  if (node.allOf) for (const n of node.allOf) validate(n, value, path, errs);
  if (node.anyOf && !node.anyOf.some((n) => { const e = []; validate(n, value, path, e); return e.length === 0; })) errs.push(`${path}: fits none of anyOf`);
  if (node.oneOf && node.oneOf.filter((n) => { const e = []; validate(n, value, path, e); return e.length === 0; }).length !== 1) errs.push(`${path}: does not fit exactly one of oneOf`);
  if (node.enum && !node.enum.includes(value)) errs.push(`${path}: ${JSON.stringify(value)} not in ${JSON.stringify(node.enum)}`);
  if (node.type === 'string') {
    if (typeof value !== 'string') return void errs.push(`${path}: not a string`);
    if (node.minLength && value.length < node.minLength) errs.push(`${path}: shorter than ${node.minLength}`);
    if (node.maxLength && value.length > node.maxLength) errs.push(`${path}: longer than ${node.maxLength}`);
    if (node.pattern && !new RegExp(node.pattern).test(value)) errs.push(`${path}: does not match ${node.pattern}`);
    if (node.format === 'uri') { try { new URL(value); } catch { errs.push(`${path}: not a URI`); } }
  }
  if (node.type === 'boolean' && typeof value !== 'boolean') errs.push(`${path}: not a boolean`);
  if (node.type === 'array') {
    if (!Array.isArray(value)) return void errs.push(`${path}: not an array`);
    if (node.items) value.forEach((v, i) => validate(node.items, v, `${path}[${i}]`, errs));
  }
  if (node.type === 'object' || node.properties || node.required) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return void errs.push(`${path}: not an object`);
    for (const r of node.required ?? []) if (!(r in value)) errs.push(`${path}: missing ${r}`);
    for (const [k, v] of Object.entries(value)) {
      if (node.properties?.[k]) validate(node.properties[k], v, `${path}.${k}`, errs);
      else if (node.additionalProperties === false) errs.push(`${path}: unknown field ${k}`);
    }
  }
}

test('server.json fits the registry schema 2025-12-11', () => {
  assert.equal(server.$schema, 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json');
  const errs = [];
  validate(schema, server, 'server', errs);
  assert.deepEqual(errs, []);
  // the validator does catch a wrong file
  const bad = []; validate(schema, { ...server, name: 'no-slash', description: 'x'.repeat(101) }, 'server', bad);
  assert.equal(bad.length, 2);
});

test('server.json, package.json and the code agree', () => {
  assert.equal(server.name, pkg.mcpName, 'the registry checks that the npm package carries this exact mcpName');
  assert.match(server.name, /^xyz\.askzayden\//, 'the name sits in the askzayden.xyz namespace (DNS or HTTP proof of the domain)');
  assert.equal(server.version, pkg.version);
  assert.equal(pkg.version, VERSION);
  const npm = server.packages.find((p) => p.registryType === 'npm');
  assert.equal(npm.identifier, pkg.name);
  assert.equal(npm.version, pkg.version);
  assert.equal(npm.transport.type, 'stdio');
  assert.deepEqual(server.remotes, [{ type: 'streamable-http', url: 'https://mcp.askzayden.xyz/mcp' }]);
  assert.ok(server.description.length <= 100);
  assert.ok(pkg.files.includes('server.json') && pkg.files.includes('src'));
  assert.ok(readFileSync(join(HERE, '..', pkg.bin['zayden-mcp']), 'utf8').startsWith('#!/usr/bin/env node'));
});

test('README names every tool and no retired name', () => {
  const md = readFileSync(join(HERE, '..', 'README.md'), 'utf8');
  for (const t of TOOLS) assert.ok(md.includes(`\`${t.name}\``), `README lists ${t.name}`);
  assert.ok(md.includes('https://mcp.askzayden.xyz/mcp'));
  assert.ok(md.includes('https://askzayden.xyz/privacy'));
  assert.doesNotMatch(md, /Gully (AI|ID|Pay|Chain|RPC|Lens|Studio)|gullychain\.xyz|485590/i);
});
