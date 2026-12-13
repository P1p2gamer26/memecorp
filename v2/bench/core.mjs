import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decideWith } from '../engine/index.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const plain = (v) => (v && typeof v === 'object' && 'value' in v ? v.value : v);

export const factsCases = () => readdirSync(DIR).filter((f) => /^cases-.*\.jsonl$/.test(f))
  .flatMap((f) => readFileSync(join(DIR, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l)))
  .filter((c) => c.facts);

// Conversación simulada: responde cada pregunta con c.answers o con los hechos del caso; si no los tiene, es un «no sé».
export function simulate(c, facts, L, exp = c.expected) {
  const asked = [...(c.asked ?? [])];
  const q0 = c.questionsAsked ?? asked.length;
  const now = [];
  let f = { ...facts };
  let out = decideWith(L, f, { asked, questionsAsked: q0 });
  while (out.outcome === 'ASK' && !exp.firstTurn && now.length < 10) {
    const q = out.question.fact;
    const ans = c.answers?.[q] ?? plain(c.facts?.[q]);
    asked.push(q);
    now.push(q);
    f = { ...f };
    if (ans === undefined || ans === null) delete f[q]; else f[q] = { value: ans, confidence: 1 };
    out = decideWith(L, f, { asked, questionsAsked: q0 + now.length });
  }
  return { out, asked: now };
}

export function check(exp, out, rs) {
  const authorityOf = (id) => rs.rules.find((r) => r.id === id)?.authority;
  const why = [];
  if (out.outcome !== exp.outcome) why.push(`outcome ${out.outcome} ≠ ${exp.outcome}`);
  const sameAuthority = exp.ruleId && out.ruleId !== exp.ruleId && authorityOf(exp.ruleId)?.type === 'fixed' && JSON.stringify(authorityOf(exp.ruleId)) === JSON.stringify(authorityOf(out.ruleId));
  if (exp.ruleId && out.ruleId !== exp.ruleId && !sameAuthority) why.push(`regla ${out.ruleId} ≠ ${exp.ruleId}`);
  if (exp.authorityContains && !out.authority?.name?.includes(exp.authorityContains)) why.push(`autoridad «${out.authority?.name ?? '-'}» no contiene «${exp.authorityContains}»`);
  if (exp.urgent !== undefined && Boolean(out.urgent) !== exp.urgent) why.push('urgente');
  if (exp.parallelReview !== undefined && Boolean(out.parallelReview) !== exp.parallelReview) why.push('revisión en paralelo');
  if (exp.reviewReason && out.reviewReason !== exp.reviewReason) why.push(`motivo ${out.reviewReason} ≠ ${exp.reviewReason}`);
  if (exp.question && out.question?.fact !== exp.question && !out.nextQuestions?.includes(exp.question)) why.push(`no pregunta ${exp.question}`);
  if (exp.noBefore && out.authority?.before) why.push('manda a conciliar a quien ya concilió');
  return why;
}

export function runCase(c, L) {
  const { out } = simulate(c, c.facts, L);
  return { id: c.id, ok: !check(c.expected, out, L.ruleset).length, outcome: out.outcome, ruleId: out.ruleId ?? null };
}

export function compare(baseL, candL, cases = factsCases()) {
  const rows = cases.map((c) => ({ before: runCase(c, baseL), after: runCase(c, candL) }));
  return {
    cases: rows.length,
    okBefore: rows.filter((r) => r.before.ok).length,
    okAfter: rows.filter((r) => r.after.ok).length,
    regressions: rows.filter((r) => r.before.ok && !r.after.ok).map((r) => r.before.id),
    changed: rows.filter((r) => r.before.outcome !== r.after.outcome || r.before.ruleId !== r.after.ruleId).map((r) => ({ id: r.before.id, before: `${r.before.outcome} ${r.before.ruleId ?? ''}`.trim(), after: `${r.after.outcome} ${r.after.ruleId ?? ''}`.trim() })),
  };
}
