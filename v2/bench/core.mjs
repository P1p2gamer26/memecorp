import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide } from '../engine/decide.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));

export const factsCases = () => readdirSync(DIR).filter((f) => /^cases-.*\.jsonl$/.test(f))
  .flatMap((f) => readFileSync(join(DIR, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l)))
  .filter((c) => c.facts);

// Mismo criterio de acierto que bench/run.mjs, en versión función para comparar dos rulesets.
export function runCase(c, L) {
  const q0 = c.questionsAsked ?? 0;
  let out = decide(c.facts, L, { questionsAsked: q0 });
  if (out.outcome === 'ASK' && !c.expected.firstTurn) {
    const f = out.question.fact;
    const ans = c.answers?.[f] ?? c.facts?.[f];
    const next = { ...c.facts };
    if (ans === undefined || ans === null) delete next[f]; else next[f] = { value: ans, confidence: 1 };
    out = decide(next, L, { questionsAsked: q0 + 1 });
  }
  const rs = L.ruleset;
  const authorityOf = (id) => rs.rules.find((r) => r.id === id)?.authority;
  const e = c.expected;
  const sameAuthority = e.ruleId && out.ruleId !== e.ruleId && authorityOf(e.ruleId)?.type === 'fixed' && JSON.stringify(authorityOf(e.ruleId)) === JSON.stringify(authorityOf(out.ruleId));
  const ok = out.outcome === e.outcome && (!e.ruleId || out.ruleId === e.ruleId || sameAuthority) && (!e.authorityContains || out.authority?.name?.includes(e.authorityContains));
  return { id: c.id, ok, outcome: out.outcome, ruleId: out.ruleId ?? null };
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
