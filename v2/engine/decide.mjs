import { getSource } from '../rules/sources.mjs';

export const OUTCOMES = ['ANSWER', 'ASK', 'HUMAN_REVIEW'];

const isUnknown = (v) => v === null || v === undefined || v === '';

// Hechos efectivos: un hecho con confianza bajo el umbral se trata como desconocido. La violencia usa un umbral menor (sesgo protector).
export function effectiveFacts(facts, cfg) {
  const eff = {};
  const lowConfidence = [];
  for (const [k, raw] of Object.entries(facts ?? {})) {
    const { value, confidence = 1 } = raw && typeof raw === 'object' && 'value' in raw ? raw : { value: raw, confidence: 1 };
    if (isUnknown(value)) continue;
    const min = k === 'violenceRisk' && value === true ? cfg.violenceThreshold : cfg.confidenceThreshold;
    if (confidence < min) { lowConfidence.push(k); continue; }
    eff[k] = value;
  }
  for (const k of cfg.unknownMeansFalse) if (!(k in eff)) eff[k] = false;
  return { eff, lowConfidence: lowConfidence.sort() };
}

function matches(cond, v) {
  if (cond && typeof cond === 'object') {
    return (cond.in ? cond.in.includes(v) : true) && (cond.lte !== undefined ? v <= cond.lte : true) && (cond.gt !== undefined ? v > cond.gt : true) && (cond.ne !== undefined ? v !== cond.ne : true);
  }
  return v === cond;
}

function evaluate(when, eff, cfg) {
  const missing = [];
  for (const [f, cond] of Object.entries(when)) {
    if (!(f in eff)) { if (cfg.unknownFailsRule.includes(f)) return { status: 'no_match', missing: [] }; missing.push(f); continue; }
    if (!matches(cond, eff[f])) return { status: 'no_match', missing: [] };
  }
  return missing.length ? { status: 'missing', missing } : { status: 'match', missing: [] };
}

const withSource = (b) => { const s = getSource(b.sourceId); return { ...b, sourceTitle: s.title, url: s.url, consultedAt: s.consultedAt }; };
const cite = (list = []) => list.map(withSource);
const stepOut = (s) => ({ text: s.text, ...(s.if ? { if: s.if } : {}), legalBasis: cite(s.legalBasis), channels: cite(s.channels) });

function amountFor(rule, eff) {
  if (rule.amountBasis !== 'tenancy') return typeof eff.amountCop === 'number' ? eff.amountCop : null;
  const term = eff.agreedTermMonths === 'indefinido' ? 12 : eff.agreedTermMonths;
  return typeof eff.monthlyRentCop === 'number' && typeof term === 'number' ? eff.monthlyRentCop * term : null;
}

function authorityOut(auth, rule, eff, rs) {
  if (auth.type === 'fixed') return { name: auth.name };
  const tiers = rs.amountTiers[auth.area];
  const cfg = rs.config;
  const cop = amountFor(rule, eff);
  const note = rule.amountBasis === 'tenancy' ? cfg.amountNote.tenancy : cfg.amountNote.claim;
  const basis = cite(rule.amountBasis === 'tenancy' ? cfg.amountNote.tenancyLegalBasis : cfg.amountNote.legalBasis);
  const pesos = (n) => '$' + Math.round(n).toLocaleString('es-CO');
  const limits = tiers.map((t, i) => (t.upToSmmlv ? `hasta ${t.upToSmmlv} salarios mínimos (${pesos(t.upToSmmlv * cfg.smmlvCop)}): ${t.name}` : `más de ${tiers[i - 1].upToSmmlv} salarios mínimos: ${t.name}`));
  if (cop === null) {
    return { name: `Juez civil: cuál depende del monto`, options: tiers.map((t) => t.name), amount: { known: false, text: `El juez depende del monto: ${limits.join('; ')}. ${note}`, legalBasis: [...basis, ...tiers.flatMap((t) => cite(t.legalBasis))] } };
  }
  const smmlv = cop / cfg.smmlvCop;
  const tier = tiers.find((t) => t.upToSmmlv === null || smmlv <= t.upToSmmlv);
  return { name: tier.name, instance: tier.instance, amount: { known: true, smmlv: Math.round(smmlv * 10) / 10, text: `Son unos ${(Math.round(smmlv * 10) / 10).toLocaleString('es-CO')} salarios mínimos de ${cfg.smmlvYear} (${pesos(cfg.smmlvCop)}). ${limits.join('; ')}. ${note}`, legalBasis: [...basis, ...cite(tier.legalBasis)] } };
}

function conciliationOut(rule, eff, rs) {
  const c = rs.conciliation;
  const general = c.exceptions.filter((e) => e.appliesTo === '*').map((e) => ({ id: e.id, text: e.text, legalBasis: cite(e.legalBasis) }));
  const exc = c.exceptions.find((e) => Array.isArray(e.appliesTo) && e.appliesTo.includes(rule.id));
  if (exc) return { ruleId: c.id, status: 'EXEMPT', text: exc.text, exceptionId: exc.id, legalBasis: cite(exc.legalBasis) };
  if (!c.requiredFor.includes(rule.id)) return { ruleId: c.id, status: 'NOT_APPLICABLE' };
  if (eff.attemptedConciliation === true) return { ruleId: c.id, status: 'FULFILLED', text: c.fulfilled.text, legalBasis: cite(c.fulfilled.legalBasis) };
  return { ruleId: c.id, status: 'REQUIRED', text: c.rule, legalBasis: cite(c.legalBasis), exceptions: general };
}

function protectionOut(rs) {
  const p = rs.config.protection;
  const steps = p.fromRules.map((id) => rs.rules.find((r) => r.id === id)).filter(Boolean).map((r) => ({ authority: r.authority.name, ...stepOut(r.steps[0]) }));
  return { notice: p.emergencyGapNotice, steps };
}

function question(fact, rs) {
  const q = rs.questions[fact];
  return q ? { fact, text: q.text, options: q.options.map(([value, label]) => ({ value, label })) } : null;
}

// Decide a partir de hechos tipados. Determinista: mismos hechos + mismo ruleset ⇒ misma salida (no lee reloj, red ni azar).
export function decide(facts, { ruleset: rs, hash }, { questionsAsked = 0 } = {}) {
  const cfg = rs.config;
  const { eff, lowConfidence } = effectiveFacts(facts, cfg);
  const ordered = rs.rules.filter((r) => r.status === 'approved' || r.status === 'source_gap').sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
  const trace = ordered.map((r) => ({ ruleId: r.id, status: r.status, ...evaluate(r.when, eff, cfg) }));
  const winIdx = trace.findIndex((t) => t.status === 'match');
  const winner = ordered[winIdx];
  const pendingAbove = trace.slice(0, winIdx).filter((t) => t.status === 'missing');
  const missingAbove = [...new Set(pendingAbove.flatMap((t) => t.missing))];
  const candidates = trace.filter((t) => t.status !== 'no_match').slice(0, 6).map((t) => t.ruleId);
  const budget = questionsAsked < cfg.maxQuestions;
  const violence = eff.violenceRisk === true;
  const base = {
    rulesetVersion: rs.version, rulesetHash: hash, facts: eff, lowConfidence, candidates,
    trace: trace.map(({ ruleId, status, missing }) => ({ ruleId, status, ...(missing.length ? { missing } : {}) })),
    urgent: violence, ...(violence ? { protection: protectionOut(rs) } : {}), disclaimer: cfg.disclaimer,
  };
  const ask = (fact) => ({ ...base, outcome: 'ASK', ruleId: null, question: question(fact, rs) });
  const review = (reason, extra = {}) => ({
    ...base, outcome: 'HUMAN_REVIEW', reviewReason: reason, ruleId: winner.id, ...extra,
    referral: { text: cfg.referral.text, inPerson: cfg.inPerson.text, etaHours: cfg.reviewEtaHours, legalBasis: cite([...cfg.referral.legalBasis, ...cfg.inPerson.legalBasis]) },
  });
  const askable = (list) => list.find((f) => rs.questions[f]?.options?.length);

  if (missingAbove.length) {
    const f = askable(missingAbove);
    if (budget && f) return ask(f);
    return review(lowConfidence.some((k) => missingAbove.includes(k)) ? 'LOW_CONFIDENCE' : 'MISSING_FACTS', { missing: missingAbove });
  }
  if (winner.status === 'source_gap') return review('SOURCE_GAP', { gap: winner.gap });
  if (winner.authority.type === 'human_review') {
    const f = !('conflictType' in eff) || eff.conflictType === 'otro' ? (budget && !('conflictType' in eff) ? 'conflictType' : null) : null;
    if (f) return ask(f);
    return review(lowConfidence.length ? 'LOW_CONFIDENCE' : 'NO_RULE');
  }
  const rival = trace.slice(winIdx + 1).map((t, i) => [t, ordered[winIdx + 1 + i]]).find(([t, r]) => t.status === 'match' && r.status === 'approved' && r.authority.type !== 'human_review' && Math.floor(r.priority) === Math.floor(winner.priority) && JSON.stringify(r.authority) !== JSON.stringify(winner.authority));
  if (rival) return review('RULE_CONFLICT', { conflictWith: rival[1].id });

  const refinesMissing = (winner.refines ?? []).filter((f) => !(f in eff));
  const f = askable(refinesMissing);
  if (budget && f) return ask(f);

  const variant = eff.attemptedConciliation === true && winner.ifConciliated ? winner.ifConciliated : null;
  const auth = variant?.authority ?? winner.authority;
  const steps = (variant?.steps ?? winner.steps).map(stepOut);
  if (winner.withLawyer) steps.push(stepOut(cfg.lawyerStep));
  return {
    ...base, outcome: 'ANSWER', ruleId: winner.id, variant: variant ? 'ifConciliated' : null,
    authority: authorityOut(auth, winner, eff, rs),
    ...(winner.beforeAuthority && !variant ? { beforeAuthority: { name: winner.beforeAuthority.name, legalBasis: cite(winner.beforeAuthority.legalBasis) } } : {}),
    explanation: winner.explanation,
    legalBasis: cite([...(variant?.legalBasis?.length ? variant.legalBasis : winner.legalBasis)]),
    previousStep: (variant?.previousStep ?? winner.previousStep) ? { text: (variant?.previousStep ?? winner.previousStep).text, legalBasis: cite((variant?.previousStep ?? winner.previousStep).legalBasis) } : null,
    conciliation: conciliationOut(winner, eff, rs), steps,
    parallelReview: Boolean(winner.parallelReview || violence), urgent: Boolean(winner.urgent || violence),
    pendingRefinements: refinesMissing,
  };
}
