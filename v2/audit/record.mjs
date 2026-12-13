import { hashOf } from '../engine/canonical.mjs';

const sourcesOf = (out) => {
  const seen = new Map();
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    if ('sourceId' in n && 'quote' in n) { seen.set(`${n.sourceId}|${n.article ?? ''}|${n.quote}`, { sourceId: n.sourceId, article: n.article ?? null }); return; }
    Object.values(n).forEach(walk);
  };
  walk(out);
  return [...seen.values()];
};

// Lo que identifica una decisión del motor. Si el replay da el mismo resumen, la decisión se reproduce.
export const decisionDigest = (out) => hashOf({
  outcome: out.outcome, ruleId: out.ruleId ?? null, reviewReason: out.reviewReason ?? null, variant: out.variant ?? null,
  authority: out.authority?.name ?? null, question: out.question?.fact ?? null, urgent: Boolean(out.urgent), parallelReview: Boolean(out.parallelReview),
  conciliation: out.conciliation?.status ?? null, sources: sourcesOf(out),
});

// Registro de una decisión del motor: sin relato ni datos personales, solo hechos tipados con su confianza.
export function engineRecord({ extraction, facts, asked = [], questionsAsked, out, L }) {
  return {
    model: extraction.model, promptVersion: extraction.promptVersion, extractorFallback: Boolean(extraction.fallback),
    facts, questionsAsked, asked, engineVersion: out.engineVersion ?? 1,
    rulesetVersion: L.ruleset.version, rulesetHash: L.hash,
    outcome: out.outcome, ruleId: out.ruleId ?? null, reviewReason: out.reviewReason ?? null,
    authority: out.authority?.name ?? null, question: out.question?.fact ?? null, urgent: Boolean(out.urgent),
    sources: sourcesOf(out), digest: decisionDigest(out),
  };
}
