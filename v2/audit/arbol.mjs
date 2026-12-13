// Flujo y camino de una decisión. Todo sale del ruleset y del motor, no de texto escrito a mano.
// El camino se recalcula con el replay: no se guarda nada nuevo. Solo expone nombres de hechos, si se conocían y valores categóricos
// (tema, rol, sí/no); nunca montos, municipio ni relato.
import { loadRuleset } from '../rules/validate.mjs';
import { decideWith, engineFor } from '../engine/index.mjs';

const LABEL = {
  conflictType: 'tema', subtype: 'subtema', role: 'rol', violenceRisk: 'hay riesgo de violencia', aggressorIsFamily: 'agresor es familiar',
  hasMinors: 'hay menores', claim: 'qué quiere', writtenLease: 'contrato escrito', hasTitleDocument: 'hay título (letra, pagaré)',
  alreadySued: 'ya lo demandaron', lockedOut: 'lo sacaron o no lo dejan entrar', mutualAgreement: 'los dos están de acuerdo',
  isCondominium: 'vive en conjunto o edificio', againstPublicEntity: 'reclama a una entidad pública', sellerIsBusiness: 'el vendedor es un negocio',
  attemptedConciliation: 'ya intentó conciliar', amountCop: 'monto', monthlyRentCop: 'canon mensual', agreedTermMonths: 'plazo pactado', municipio: 'municipio',
};
const CATEGORICAL = new Set(['conflictType', 'subtype', 'role', 'claim']);
const BOOLEAN_FACTS = new Set(['violenceRisk', 'aggressorIsFamily', 'hasMinors', 'writtenLease', 'hasTitleDocument', 'alreadySued', 'lockedOut', 'mutualAgreement', 'isCondominium', 'againstPublicEntity', 'sellerIsBusiness', 'attemptedConciliation']);

const factLabel = (f) => LABEL[f] ?? f;
const val = (v) => (v === true ? 'sí' : v === false ? 'no' : String(v));
const condText = (c) => {
  if (c && typeof c === 'object') {
    if (c.in) return `uno de: ${c.in.join(', ')}`;
    if (c.ne !== undefined) return `distinto de ${val(c.ne)}`;
    if (c.lte !== undefined) return `hasta ${c.lte}`;
    if (c.gt !== undefined) return `más de ${c.gt}`;
  }
  return val(c);
};

export const authorityLabel = (r) => (r.authority?.type === 'fixed' ? r.authority.name
  : r.authority?.type === 'by_amount' ? (r.authority.area === 'sucesion' ? 'Juez según el valor de la herencia' : 'Juez según el monto')
  : r.authority?.type === 'human_review' ? 'Se conecta con una persona' : null);

// Datos del flujo: los umbrales y límites salen de las reglas vigentes.
export function flowData(L) {
  const cfg = L.ruleset.config;
  return {
    version: L.ruleset.version, hash: L.hash.slice(0, 16),
    config: { confidenceThreshold: cfg.confidenceThreshold, violenceThreshold: cfg.violenceThreshold, maxQuestions: cfg.maxQuestions, classification: cfg.classification.map(factLabel), reviewEtaHours: cfg.reviewEtaHours },
  };
}

// Camino de una decisión registrada: las reglas que el motor evaluó, en orden, hasta la que decidió.
export function decisionPath(payload) {
  let L;
  try { L = loadRuleset(payload.rulesetVersion); } catch { return { supported: false, why: `No se pudo cargar la versión ${payload.rulesetVersion} de las reglas.` }; }
  if (L.hash !== payload.rulesetHash) return { supported: false, why: 'La huella de esa versión de las reglas no coincide con la registrada.' };
  if (engineFor(L) !== 2) return { supported: false, why: `La versión ${payload.rulesetVersion} usa el motor anterior, que no guardaba el recorrido regla por regla.` };
  const out = decideWith(L, payload.facts, { asked: payload.asked ?? [], questionsAsked: payload.questionsAsked });
  const byId = new Map(L.ruleset.rules.map((r) => [r.id, r]));
  const cfg = L.ruleset.config;
  const known = new Set(Object.keys(out.facts));
  const facts = Object.entries(payload.facts ?? {}).map(([f, raw]) => {
    const v = raw && typeof raw === 'object' && 'value' in raw ? raw.value : raw;
    const conf = raw && typeof raw === 'object' && 'confidence' in raw ? raw.confidence : 1;
    const usable = known.has(f);
    const shown = !usable ? null : CATEGORICAL.has(f) ? String(v) : BOOLEAN_FACTS.has(f) ? val(v) : 'informado';
    return { fact: f, label: factLabel(f), usable, confidence: Math.round(conf * 100) / 100, value: shown, askedToPerson: (payload.asked ?? []).includes(f) };
  });
  const steps = out.trace.map((t) => {
    const r = byId.get(t.ruleId);
    return { ruleId: t.ruleId, priority: r.priority, status: t.status, missing: (t.missing ?? []).map(factLabel), authority: authorityLabel(r) };
  });
  return {
    supported: true, rulesetVersion: L.ruleset.version, outcome: out.outcome, ruleId: out.ruleId ?? null, reviewReason: out.reviewReason ?? null,
    authority: out.outcome === 'ANSWER' ? out.authority?.name ?? null : null,
    nextQuestion: out.outcome === 'ASK' ? { fact: out.question?.fact, label: factLabel(out.question?.fact) } : null,
    questionsAsked: (payload.asked ?? []).map(factLabel), maxQuestions: cfg.maxQuestions,
    thresholds: { confidence: cfg.confidenceThreshold, violence: cfg.violenceThreshold },
    facts, steps, lowConfidence: (out.lowConfidence ?? []).map(factLabel),
    urgent: Boolean(out.urgent),
  };
}
