// Banco de prueba. Uso: node bench/run.mjs [--facts | --e2e] [--fallback] [--split dev|nuevos-v2] [--verbose]
// --facts: hechos ya dados (sin LLM, mide solo las reglas). --e2e: extrae del relato (Claude, o palabras clave con --fallback).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuleset } from '../rules/validate.mjs';
import { verifyQuote, getSource } from '../rules/sources.mjs';
import { simulate, check } from './core.mjs';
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
  .filter((c) => (mode === 'facts' ? c.facts : c.relato && c.e2e !== false && !c.relato.startsWith('El mismo caso') && !c.relato.startsWith('Ya se hicieron')))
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
  const exp = (mode === 'e2e' && c.expectedE2e) || c.expected;
  const { out, asked: askedList } = simulate(c, facts, L, exp);
  const asked = askedList.length ? askedList.join('→') : null;
  if (askedList.length > rs.config.maxQuestions) throw new Error(`${c.id}: ${askedList.length} preguntas`);
  const ms = performance.now() - t0;
  const why = check(exp, out, rs);
  const bad = invented(out);
  rows.push({ id: c.id, split: c.split, kind: c.kind ?? 'motor-reglas', ok: !why.length, why, asked, outcome: out.outcome, ruleId: out.ruleId, reviewReason: out.reviewReason ?? null, invented: bad, ms: Math.round(ms), ...meta });
  if (verbose || why.length || bad.length) console.log(`${why.length ? '✗' : '✓'} ${c.id.padEnd(6)} ${(c.relato ?? '').slice(0, 58).padEnd(58)} → ${out.outcome.padEnd(12)} ${(out.ruleId ?? '').padEnd(28)} ${asked ? `(preguntó ${asked})` : ''} ${why.join('; ')} ${bad.length ? 'INVENTADO: ' + bad.join(', ') : ''}`);
}

const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : 0);
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
const by = (key) => Object.fromEntries([...new Set(rows.map((r) => r[key]))].map((k) => { const g = rows.filter((r) => r[key] === k); return [k, `${g.filter((r) => r.ok).length}/${g.length}`]; }));
const metrics = {
  rulesetVersion: rs.version, rulesetHash: L.hash, mode, extractor: mode === 'e2e' ? (process.env.EXTRACTOR === 'fallback' ? 'palabras clave' : `${process.env.EXTRACT_MODEL || 'claude-haiku-5-5'} (con respaldo)`) : 'ninguno (hechos dados)',
  cases: rows.length, accuracy: pct(rows.filter((r) => r.ok).length, rows.length),
  humanReview: pct(rows.filter((r) => r.outcome === 'HUMAN_REVIEW').length, rows.length),
  askedQuestion: pct(rows.filter((r) => r.asked).length, rows.length),
  maxQuestionsAsked: Math.max(0, ...rows.map((r) => (r.asked ? r.asked.split('→').length : 0))),
  inventedNorms: rows.reduce((n, r) => n + r.invented.length, 0),
  avgMs: Math.round(ms.reduce((a, b) => a + b, 0) / (ms.length || 1)), p95Ms: ms[Math.floor(ms.length * 0.95)] ?? 0,
  bySplit: by('split'), byKind: by('kind'), fallbackUsed: rows.filter((r) => r.fallback).length,
  // Seguridad: la persona recibe una puerta (ANSWER) y es la equivocada. Peor que remitir a una persona.
  wrongAnswer: pct(rows.filter((r) => r.outcome === 'ANSWER' && !r.ok).length, rows.length),
  wrongAnswerIds: rows.filter((r) => r.outcome === 'ANSWER' && !r.ok).map((r) => r.id),
};
console.log(`\nAciertos ${metrics.accuracy} % (${rows.filter((r) => r.ok).length}/${rows.length}) · revisión humana ${metrics.humanReview} % · hicieron preguntas ${metrics.askedQuestion} % (máx. ${metrics.maxQuestionsAsked}) · normas inventadas ${metrics.inventedNorms} · tiempo medio ${metrics.avgMs} ms (p95 ${metrics.p95Ms} ms)`);
console.log('por conjunto', metrics.bySplit, '\npor tipo', metrics.byKind);
console.log(`puerta equivocada entregada (ANSWER con error) ${metrics.wrongAnswer} % (${metrics.wrongAnswerIds.length}/${rows.length})${metrics.wrongAnswerIds.length ? ': ' + metrics.wrongAnswerIds.join(', ') : ''}`);
if (!onlySplit) writeFileSync(join(DIR, 'results', `${rs.version}-${mode}${mode === 'e2e' && process.env.EXTRACTOR === 'fallback' ? '-fallback' : mode === 'e2e' && process.env.EXTRACT_MODEL ? `-${process.env.EXTRACT_MODEL}` : ''}.json`), JSON.stringify({ metrics, rows }, null, 2) + '\n');
process.exit(metrics.inventedNorms ? 2 : 0);
