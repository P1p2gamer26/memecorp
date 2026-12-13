import { getSource } from '../rules/sources.mjs';

// Motor para rulesets 2.x (mismas decisiones que motor-reglas 2.0.0): hasta maxQuestions preguntas en toda la conversación,
// nunca repite una pregunta, primero clasifica, y si al final falta un dato que decide la puerta remite a una persona sin nombrar autoridad.
const isUnknown = (v) => v === null || v === undefined || v === '';
const uniq = (a) => [...new Set(a)];

function effectiveFacts(facts, cfg) {
  const eff = {};
  const lowConfidence = [];
  for (const [k, raw] of Object.entries(facts ?? {})) {
    const { value, confidence = 1 } = raw && typeof raw === 'object' && 'value' in raw ? raw : { value: raw, confidence: 1 };
    if (isUnknown(value)) continue;
    const min = k === 'violenceRisk' && value === true ? cfg.violenceThreshold : cfg.confidenceThreshold;
    if (confidence < min) { lowConfidence.push(k); continue; }
    eff[k] = value;
  }
  return { eff, lowConfidence: lowConfidence.sort() };
}

function matches(cond, v) {
  if (cond && typeof cond === 'object') {
    return (cond.in ? cond.in.includes(v) : true) && (cond.lte !== undefined ? v <= cond.lte : true) && (cond.gt !== undefined ? v > cond.gt : true) && (cond.ne !== undefined ? v !== cond.ne : true);
  }
  return v === cond;
}

const withSource = (b) => { const s = getSource(b.sourceId); return { ...b, sourceTitle: s.title, url: s.url, consultedAt: s.consultedAt }; };
const cite = (list = []) => list.map(withSource);
const stepOut = (s) => ({ text: s.text, ...(s.if ? { if: s.if } : {}), legalBasis: cite(s.legalBasis), channels: cite(s.channels) });
const pesos = (n) => '$' + Math.round(n).toLocaleString('es-CO');

function amountFor(rule, eff) {
  if (rule.amountBasis !== 'tenancy') return typeof eff.amountCop === 'number' ? eff.amountCop : null;
  const term = eff.agreedTermMonths === 'indefinido' ? 12 : eff.agreedTermMonths;
  return typeof eff.monthlyRentCop === 'number' && typeof term === 'number' ? eff.monthlyRentCop * term : null;
}

function authorityOut(auth, rule, eff, cop, rs) {
  const extra = {
    ...(auth.before ? { before: { name: auth.before.name, legalBasis: cite(auth.before.legalBasis) } } : {}),
    ...(auth.next ? { next: { name: auth.next.name, legalBasis: cite(auth.next.legalBasis) } } : {}),
  };
  if (auth.type === 'fixed') return { name: auth.name, ...extra };
  const cfg = rs.config;
  const n = cfg.amountNote;
  const tiers = rs.amountTiers[auth.area];
  const tenancy = rule.amountBasis === 'tenancy';
  const smmlv = cop / cfg.smmlvCop;
  const tier = tiers.find((t) => t.upToSmmlv === null || smmlv <= t.upToSmmlv);
  const enSmmlv = `${(Math.round(smmlv * 10) / 10).toLocaleString('es-CO')} salarios mínimos de ${cfg.smmlvYear} (${pesos(cfg.smmlvCop)})`;
  const monto = tenancy
    ? `El canon es ${pesos(eff.monthlyRentCop)} y ${eff.agreedTermMonths === 'indefinido' ? 'el contrato no tiene plazo, así que se cuentan 12 meses' : `el plazo pactado al inicio es de ${eff.agreedTermMonths} meses`}: el monto del proceso es ${pesos(cop)}, que son ${enSmmlv}.`
    : `${auth.area === 'sucesion' ? 'Los bienes valen' : 'Reclamas'} ${pesos(cop)}, que son ${enSmmlv}.`;
  const limits = tiers.map((t, i) => (t.upToSmmlv ? `hasta ${t.upToSmmlv} salarios mínimos (${pesos(t.upToSmmlv * cfg.smmlvCop)}): ${t.name}` : `más de ${tiers[i - 1].upToSmmlv} salarios mínimos: ${t.name}`));
  const note = tenancy ? n.tenancy : n.byArea?.[auth.area] ?? n.claim;
  const basis = tenancy ? n.tenancyLegalBasis : n.byAreaLegalBasis?.[auth.area] ?? n.legalBasis;
  return {
    name: tier.name, instance: tier.instance, ...extra,
    amount: { known: true, smmlv: Math.round(smmlv * 10) / 10, text: `${monto} El juez depende del monto: ${limits.join('; ')}. ${note}`, legalBasis: [...cite(basis), ...cite(tier.legalBasis)] },
  };
}

function protectionOut(rs) {
  const p = rs.config.protection;
  const steps = p.fromRules.map((id) => rs.rules.find((r) => r.id === id)).filter(Boolean).map((r) => ({ authority: r.authority.name, ...stepOut(r.steps[0]) }));
  return { notice: p.emergencyGapNotice, steps };
}

function question(fact, rs, eff) {
  const q = rs.questions[fact];
  if (!q) return null;
  const opts = q.optionsByType?.[eff.conflictType] ?? q.options;
  return { fact, text: q.byType?.[eff.conflictType] ?? q.text, options: opts.map(([value, label]) => ({ value, label })) };
}

// Determinista: mismos hechos + mismas preguntas hechas + mismo ruleset ⇒ misma salida.
export function decide2(facts, { ruleset: rs, hash }, { asked = [] } = {}) {
  const cfg = rs.config;
  const { eff, lowConfidence } = effectiveFacts(facts, cfg);
  const askedSet = new Set(asked);
  const val = (f, askIf = []) => (f in eff ? eff[f] : cfg.unknownMeansFalse.includes(f) && !askIf.includes(f) ? false : null);
  const ordered = rs.rules.filter((r) => r.status === 'approved').sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));

  const trace = [];
  const pending = [];
  let winner = null;
  for (const r of ordered) {
    let status = 'match';
    const missing = [];
    for (const [f, cond] of Object.entries(r.when)) {
      const v = val(f, r.askIfUnknown);
      if (v === null && cfg.unknownFailsRule.includes(f)) { status = 'no_match'; break; }
      if (v === null) { missing.push(f); continue; }
      if (!matches(cond, v)) { status = 'no_match'; break; }
    }
    if (status === 'match' && missing.length) status = 'missing';
    trace.push({ ruleId: r.id, status, ...(status === 'missing' ? { missing } : {}) });
    if (status === 'match') { winner = r; break; }
    if (status === 'missing') pending.push(...missing);
  }

  const violence = eff.violenceRisk === true;
  const cupo = Math.max(0, cfg.maxQuestions - askedSet.size);
  const noWayOut = ['conflictType', 'role'].some((c) => askedSet.has(c) && !(c in eff));
  const choose = (list) => {
    const open = noWayOut ? [] : uniq(list).filter((c) => !askedSet.has(c) && rs.questions[c]);
    const clas = open.filter((c) => cfg.classification.includes(c));
    return { next: (clas.length ? clas : open).slice(0, Math.min(2, cupo)), unresolved: uniq(list) };
  };
  const base = {
    engineVersion: 2, rulesetVersion: rs.version, rulesetHash: hash, facts: eff, asked: [...askedSet], lowConfidence,
    candidates: trace.filter((t) => t.status !== 'no_match').slice(0, 6).map((t) => t.ruleId), trace,
    urgent: Boolean(winner.urgent) || violence, ...(violence ? { protection: protectionOut(rs) } : {}), disclaimer: cfg.disclaimer,
  };
  const ask = (next) => ({ ...base, outcome: 'ASK', ruleId: null, question: question(next[0], rs, eff), nextQuestions: next, questionsLeft: cupo - 1 });
  const review = (missing) => ({
    ...base, outcome: 'HUMAN_REVIEW', ruleId: winner.id,
    reviewReason: missing.length ? (missing.some((f) => lowConfidence.includes(f)) ? 'LOW_CONFIDENCE' : 'MISSING_FACTS') : lowConfidence.length ? 'LOW_CONFIDENCE' : 'NO_RULE',
    ...(missing.length ? { missing } : {}),
    referral: { text: cfg.referral.text, inPerson: cfg.inPerson.text, etaHours: cfg.reviewEtaHours, legalBasis: cite([...cfg.referral.legalBasis, ...cfg.inPerson.legalBasis]) },
  });

  if (winner.authority.type === 'human_review') {
    const { next, unresolved } = choose(pending);
    if (next.length) return ask(next);
    const subtypeOpen = !('subtype' in eff) && !askedSet.has('subtype') && rs.questions.subtype?.optionsByType?.[eff.conflictType] && cupo > 0 && !noWayOut;
    return subtypeOpen ? ask(['subtype']) : review(unresolved);
  }

  const variant = eff.attemptedConciliation === true && winner.ifConciliated ? winner.ifConciliated : null;
  const auth = variant?.authority ?? winner.authority;
  const cop = amountFor(winner, eff);
  const missingAbove = uniq(pending);
  const refinesMissing = (winner.refines ?? []).filter((f) => val(f) === null);
  const { next, unresolved } = choose([...pending, ...refinesMissing]);
  const amountFields = winner.amountBasis === 'tenancy' ? ['monthlyRentCop', 'agreedTermMonths'] : ['amountCop'];
  const missingAmount = auth.type === 'by_amount' && cop === null ? amountFields.filter((f) => val(f) === null) : [];
  const missingClass = refinesMissing.filter((f) => cfg.classification.includes(f));
  const decidesDoor = uniq([...missingAbove, ...missingAmount, ...missingClass]);
  const toConfirm = unresolved.filter((f) => !decidesDoor.includes(f));
  if ((!next.length && (decidesDoor.length || noWayOut)) || missingClass.some((f) => askedSet.has(f))) return review(decidesDoor);
  if (next.length) return ask(next);

  const steps = (variant?.steps ?? winner.steps).map(stepOut);
  if (winner.withLawyer) steps.push(stepOut(eff.role === 'demandado' ? cfg.lawyerDefenseStep : cfg.lawyerStep));
  const c = rs.conciliation;
  const conciliation = c.requiredFor.includes(winner.id)
    ? variant || eff.attemptedConciliation === true
      ? { ruleId: c.id, status: 'FULFILLED' }
      : { ruleId: c.id, status: 'REQUIRED', exceptions: c.exceptions.filter((e) => e.appliesTo === '*').map((e) => ({ id: e.id, text: e.text, legalBasis: cite(e.legalBasis) })) }
    : null;
  return {
    ...base, outcome: 'ANSWER', ruleId: winner.id, variant: variant ? 'ifConciliated' : null,
    authority: authorityOut(auth, winner, eff, cop, rs),
    legalBasis: cite(variant?.legalBasis?.length ? variant.legalBasis : winner.legalBasis),
    steps, ...(conciliation ? { conciliation } : {}),
    parallelReview: Boolean(winner.parallelReview || winner.confidence < cfg.confidenceThreshold || violence),
    pendingRefinements: toConfirm,
  };
}
