import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyQuote, getSource } from './sources.mjs';
import { hashOf } from '../engine/canonical.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
export const FACTS = ['conflictType', 'subtype', 'role', 'violenceRisk', 'aggressorIsFamily', 'hasMinors', 'attemptedConciliation', 'amountCop', 'hasTitleDocument', 'writtenLease', 'claim', 'alreadySued', 'lockedOut', 'monthlyRentCop', 'agreedTermMonths', 'municipio', 'mutualAgreement', 'isCondominium', 'againstPublicEntity', 'sellerIsBusiness'];
const STATUS = ['approved', 'draft', 'source_gap', 'retired'];

function* basisEntries(node, path = '') {
  if (Array.isArray(node)) { for (let i = 0; i < node.length; i++) yield* basisEntries(node[i], `${path}[${i}]`); return; }
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node)) {
    if ((k === 'legalBasis' || k === 'tenancyLegalBasis' || k === 'channels') && Array.isArray(v)) for (let i = 0; i < v.length; i++) yield [`${path}.${k}[${i}]`, v[i]];
    else yield* basisEntries(v, `${path}.${k}`);
  }
}

export function validateRuleset(rs) {
  const errors = [];
  if (!/^\d+\.\d+\.\d+$/.test(rs.version ?? '')) errors.push('version debe ser semver');
  if (!Array.isArray(rs.rules) || !rs.rules.length) errors.push('rules vacío');
  const major = Number.parseInt(rs.version ?? '0', 10);
  const ids = new Set();
  const prios = new Map();
  for (const r of rs.rules ?? []) {
    const at = `regla ${r.id}`;
    if (!r.id || ids.has(r.id)) errors.push(`${at}: id vacío o repetido`);
    ids.add(r.id);
    if (!STATUS.includes(r.status)) errors.push(`${at}: status inválido (${r.status})`);
    if (typeof r.priority !== 'number') errors.push(`${at}: priority debe ser número`);
    for (const f of [...Object.keys(r.when ?? {}), ...(r.refines ?? []), ...(r.askIfUnknown ?? [])]) if (!FACTS.includes(f)) errors.push(`${at}: hecho desconocido "${f}"`);
    if (r.status === 'approved') {
      if (prios.has(r.priority)) errors.push(`${at}: misma prioridad que ${prios.get(r.priority)} (el orden debe ser total)`);
      prios.set(r.priority, r.id);
      if (!['fixed', 'by_amount', 'human_review'].includes(r.authority?.type)) errors.push(`${at}: authority.type inválido`);
      if (r.authority?.type !== 'human_review' && !r.legalBasis?.length) errors.push(`${at}: regla aprobada sin legalBasis`);
      if (r.authority?.type === 'by_amount' && !rs.amountTiers?.[r.authority.area]) errors.push(`${at}: no hay tramos de cuantía para ${r.authority.area}`);
      if (major >= 2) {
        for (const k of ['explanation', 'previousStep', 'beforeAuthority']) if (k in r || (r.ifConciliated && k in r.ifConciliated)) errors.push(`${at}: ${k} ya no se usa; lo que diga va como paso de la ruta con su cita`);
        for (const st of [...(r.steps ?? []), ...(r.ifConciliated?.steps ?? [])]) if (!st.legalBasis?.length) errors.push(`${at}: el paso «${String(st.text).slice(0, 50)}» no tiene cita textual de la ley`);
      }
    }
    if (r.status === 'source_gap' && (!r.gap || r.authority)) errors.push(`${at}: una regla source_gap explica el vacío y no nombra autoridad`);
  }
  const defaults = (rs.rules ?? []).filter((r) => r.status === 'approved' && !Object.keys(r.when ?? {}).length);
  if (defaults.length !== 1 || defaults[0].authority?.type !== 'human_review') errors.push('debe haber exactamente una regla por defecto (sin condiciones) y debe remitir a revisión humana');
  for (const id of [...(rs.conciliation?.requiredFor ?? []), ...(rs.conciliation?.exceptions ?? []).flatMap((e) => (Array.isArray(e.appliesTo) ? e.appliesTo : []))]) if (!ids.has(id)) errors.push(`conciliación: regla desconocida ${id}`);
  for (const [path, b] of basisEntries(rs)) {
    if (!b?.sourceId || !getSource(b.sourceId)) { errors.push(`${path}: sourceId ausente o fuera de la lista verificada`); continue; }
    const v = verifyQuote(b);
    if (!v.ok) errors.push(`${path}: ${v.reason}`);
  }
  return errors;
}

export function changelog() {
  return JSON.parse(readFileSync(join(DIR, 'changelog.json'), 'utf8'));
}

export function readRuleset(version) {
  const f = join(DIR, 'rulesets', `${version}.json`);
  if (!existsSync(f)) throw new Error(`no existe el ruleset ${version}`);
  return JSON.parse(readFileSync(f, 'utf8'));
}

const loaded = new Map();
// Carga una versión, la valida completa y comprueba que su hash es el registrado en el changelog. Si algo falla, no carga.
export function loadRuleset(version = changelog().current) {
  if (loaded.has(version)) return loaded.get(version);
  const rs = readRuleset(version);
  const errors = validateRuleset(rs);
  const hash = hashOf(rs);
  const entry = changelog().entries.find((e) => e.version === version);
  if (!entry) errors.push(`la versión ${version} no está en el changelog`);
  else if (entry.hash !== hash) errors.push(`el hash de ${version} no coincide con el changelog: el archivo fue modificado`);
  if (errors.length) throw new Error(`ruleset ${version} rechazado:\n  ${errors.join('\n  ')}`);
  const out = { ruleset: rs, hash, entry };
  loaded.set(version, out);
  return out;
}

export function sourceGapReport(rs) {
  const known = JSON.parse(readFileSync(join(DIR, 'source-gaps.json'), 'utf8')).gaps;
  const lines = ['# SOURCE_GAP: lo que la lista de fuentes verificadas no cubre', '', `Generado por \`node rules/validate.mjs --report\` con el ruleset ${rs.version}. Nada de esto se afirma en la orientación: si un caso lo necesita, va a revisión humana.`, '', '| Vacío | Dónde aparece | Qué hace el sistema |', '|---|---|---|'];
  for (const r of rs.rules.filter((x) => x.status === 'retired' && x.gap)) lines.push(`| ${r.gap} | Regla ${r.id} (retirada) | No se cita; el caso sigue por la regla general |`);
  for (const r of rs.rules.filter((x) => x.status === 'source_gap')) lines.push(`| ${r.gap} | Regla ${r.id} (${Object.entries(r.when).map(([k, v]) => `${k}=${v}`).join(', ')}) | HUMAN_REVIEW con motivo SOURCE_GAP |`);
  for (const g of rs.conciliation?.sourceGaps ?? []) lines.push(`| ${g} | Regla CONCILIACION_PREVIA | No se menciona la excepción |`);
  for (const g of known) lines.push(`| ${g.gap} | ${g.where} | ${g.behavior} |`);
  return lines.join('\n') + '\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const versions = process.argv.includes('--all') ? readdirSync(join(DIR, 'rulesets')).map((f) => f.replace(/\.json$/, '')) : [process.argv.find((a) => /^\d+\.\d+\.\d+$/.test(a)) ?? changelog().current];
  let fail = false;
  for (const v of versions) {
    const rs = readRuleset(v);
    const errors = validateRuleset(rs);
    const n = rs.rules.filter((r) => r.status === 'approved').length;
    const quotes = [...basisEntries(rs)].length;
    if (errors.length) { fail = true; console.log(`✗ ${v}: ${errors.length} errores\n  ${errors.join('\n  ')}`); } else console.log(`✓ ${v}: ${n} reglas aprobadas, ${quotes} citas literales verificadas, hash ${hashOf(rs).slice(0, 16)}…`);
    if (process.argv.includes('--report') && !errors.length) { writeFileSync(join(DIR, '..', 'SOURCE_GAPS.md'), sourceGapReport(rs)); console.log('  SOURCE_GAPS.md escrito'); }
  }
  process.exit(fail ? 1 : 0);
}
