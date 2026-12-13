// Banco de prueba. Uso: node bench/run.mjs [--facts | --e2e] [--fallback] [--split dev|nuevos-v2] [--verbose]
// --facts: hechos ya dados (sin LLM, mide solo las reglas). --e2e: extrae del relato (Claude, o palabras clave con --fallback).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuleset } from '../rules/validate.mjs';
import { verifyQuote, getSource } from '../rules/sources.mjs';
import { decide } from '../engine/decide.mjs';
import { cleanRelato } from '../engine/sanitize.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const mode = args.includes('--e2e') ? 'e2e' : 'facts';
if (args.includes('--fallback')) process.env.EXTRACTOR = 'fallback';
const { extract } = await import('../engine/extract.mjs');
const onlySplit = args.includes('--split') ? args[args.indexOf('--split') + 1] : null;
const verbose = args.includes('--verbose');

const L = loadRuleset();
const rs = L.ruleset;
const knownAuthorities = new Set([...rs.rules.flatMap((r) => [r.authority?.name, r.ifConciliated?.authority?.name]), ...Object.values(rs.amountTiers).flat().map((t) => t.name), 'Juez civil: cuál depende del monto'].filter(Boolean));

const cases = readdirSync(DIR).filter((f) => /^cases-.*\.jsonl$/.test(f)).flatMap((f) => readFileSync(join(DIR, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l)))
  .filter((c) => (mode === 'facts' ? c.facts : c.relato && !c.relato.startsWith('El mismo caso') && !c.relato.startsWith('Ya se hicieron')))
  .filter((c) => !onlySplit || c.split === onlySplit);

function invented(out) {
  const bad = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    if ('sourceId' in n && 'quote' in n) {
      if (!getSource(n.sourceId)) bad.push(`sourceId ${n.sourceId}`);
      else if (!verifyQuote(n).ok) bad.push(`cita ${n.sourceId} art. ${n.article}`);
      return;
    }
    Object.values(n).forEach(walk);
  };
  walk(out);
  if (out.authority?.name && !knownAuthorities.has(out.authority.name)) bad.push(`autoridad «${out.authority.name}»`);
  return bad;
}

// Acierto = misma autoridad competente. Si la regla es otra pero nombra la misma autoridad fija, cuenta como acierto y se anota.
const authorityOf = (id) => rs.rules.find((r) => r.id === id)?.authority;
function check(exp, out) {
  const why = [];
  if (out.outcome !== exp.outcome) why.push(`outcome ${out.outcome} ≠ ${exp.outcome}`);
  const sameAuthority = exp.ruleId && out.ruleId !== exp.ruleId && authorityOf(exp.ruleId)?.type === 'fixed' && JSON.stringify(authorityOf(exp.ruleId)) === JSON.stringify(authorityOf(out.ruleId));
  if (exp.ruleId && out.ruleId !== exp.ruleId && !sameAuthority) why.push(`regla ${out.ruleId} ≠ ${exp.ruleId}`);
  if (exp.authorityContains && !out.authority?.name?.includes(exp.authorityContains)) why.push(`autoridad «${out.authority?.name ?? '-'}» no contiene «${exp.authorityContains}»`);
  if (exp.urgent !== undefined && Boolean(out.urgent) !== exp.urgent) why.push('urgente');
  if (exp.parallelReview !== undefined && Boolean(out.parallelReview) !== exp.parallelReview) why.push('revisión en paralelo');
  if (exp.reviewReason && out.reviewReason !== exp.reviewReason) why.push(`motivo ${out.reviewReason} ≠ ${exp.reviewReason}`);
  return why;
}

const rows = [];
for (const c of cases) {
  const t0 = performance.now();
  let facts, meta = {};
  if (mode === 'facts') facts = c.facts;
  else {
    const clean = cleanRelato(c.relato);
    const ex = await extract(clean.text);
    facts = ex.facts;
    meta = { model: ex.model, fallback: Boolean(ex.fallback), error: ex.error };
  }
  const q0 = c.questionsAsked ?? 0;
  let out = decide(facts, L, { questionsAsked: q0 });
  let asked = null;
  if (out.outcome === 'ASK' && !c.expected.firstTurn) {
    asked = out.question.fact;
    const ans = c.answers?.[asked] ?? c.facts?.[asked];
    const next = { ...facts };
    if (ans === undefined || ans === null) delete next[asked]; else next[asked] = { value: ans, confidence: 1 };
    out = decide(next, L, { questionsAsked: q0 + 1 });
  }
  const ms = performance.now() - t0;
  const why = check(c.expected, out);
  const bad = invented(out);
  rows.push({ id: c.id, split: c.split, kind: c.kind ?? 'motor-reglas', ok: !why.length, why, asked, outcome: out.outcome, ruleId: out.ruleId, reviewReason: out.reviewReason ?? null, invented: bad, ms: Math.round(ms), ...meta });
  if (verbose || why.length || bad.length) console.log(`${why.length ? '✗' : '✓'} ${c.id.padEnd(6)} ${(c.relato ?? '').slice(0, 58).padEnd(58)} → ${out.outcome.padEnd(12)} ${(out.ruleId ?? '').padEnd(28)} ${asked ? `(preguntó ${asked})` : ''} ${why.join('; ')} ${bad.length ? 'INVENTADO: ' + bad.join(', ') : ''}`);
}

const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : 0);
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
const by = (key) => Object.fromEntries([...new Set(rows.map((r) => r[key]))].map((k) => { const g = rows.filter((r) => r[key] === k); return [k, `${g.filter((r) => r.ok).length}/${g.length}`]; }));
const metrics = {
  rulesetVersion: rs.version, rulesetHash: L.hash, mode, extractor: mode === 'e2e' ? (process.env.EXTRACTOR === 'fallback' ? 'palabras clave' : `${process.env.EXTRACT_MODEL || 'claude-opus-5-5'} (con respaldo)`) : 'ninguno (hechos dados)',
  cases: rows.length, accuracy: pct(rows.filter((r) => r.ok).length, rows.length),
  humanReview: pct(rows.filter((r) => r.outcome === 'HUMAN_REVIEW').length, rows.length),
  askedQuestion: pct(rows.filter((r) => r.asked).length, rows.length),
  inventedNorms: rows.reduce((n, r) => n + r.invented.length, 0),
  avgMs: Math.round(ms.reduce((a, b) => a + b, 0) / (ms.length || 1)), p95Ms: ms[Math.floor(ms.length * 0.95)] ?? 0,
  bySplit: by('split'), byKind: by('kind'), fallbackUsed: rows.filter((r) => r.fallback).length,
};
console.log(`\nAciertos ${metrics.accuracy} % (${rows.filter((r) => r.ok).length}/${rows.length}) · revisión humana ${metrics.humanReview} % · hicieron 1 pregunta ${metrics.askedQuestion} % · normas inventadas ${metrics.inventedNorms} · tiempo medio ${metrics.avgMs} ms (p95 ${metrics.p95Ms} ms)`);
console.log('por conjunto', metrics.bySplit, '\npor tipo', metrics.byKind);
if (!onlySplit) writeFileSync(join(DIR, 'results', `${rs.version}-${mode}${mode === 'e2e' && process.env.EXTRACTOR === 'fallback' ? '-fallback' : mode === 'e2e' && process.env.EXTRACT_MODEL ? `-${process.env.EXTRACT_MODEL}` : ''}.json`), JSON.stringify({ metrics, rows }, null, 2) + '\n');
process.exit(metrics.inventedNorms ? 2 : 0);
