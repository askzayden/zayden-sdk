// A small JSON-schema check for the subset the spec uses: required keys present and declared types right.
// Extra fields are fine (the API may add); a missing or retyped field is a contract break.
export function conform(value, schema, spec, at = '$') {
  const out = [];
  const deref = (s) => (s?.$ref ? spec.components.schemas[s.$ref.split('/').pop()] : s);
  const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
  const walk = (v, s0, p) => {
    const s = deref(s0);
    if (!s || !Object.keys(s).length) return;
    if (s.oneOf) {
      if (!s.oneOf.some((alt) => conform(v, alt, spec, p).length === 0)) out.push(`${p}: matches none of the allowed shapes (got ${typeOf(v)})`);
      return;
    }
    if (s.enum && !s.enum.includes(v)) out.push(`${p}: ${JSON.stringify(v)} is not one of ${s.enum.join(', ')}`);
    if (s.type) {
      const want = Array.isArray(s.type) ? s.type : [s.type];
      const got = typeOf(v);
      if (!want.includes(got) && !(got === 'integer' && want.includes('number'))) { out.push(`${p}: expected ${want.join(' or ')}, got ${got}`); return; }
    }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const k of s.required ?? []) if (!(k in v)) out.push(`${p}.${k}: missing`);
      for (const [k, sub] of Object.entries(s.properties ?? {})) if (k in v) walk(v[k], sub, `${p}.${k}`);
    }
    if (Array.isArray(v) && s.items) v.slice(0, 25).forEach((x, i) => walk(x, s.items, `${p}[${i}]`));
  };
  walk(value, schema, at);
  return out;
}
