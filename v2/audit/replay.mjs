import { loadRuleset } from '../rules/validate.mjs';
import { decideWith } from '../engine/index.mjs';
import { decisionDigest } from './record.mjs';

// Reproduce la decisión del motor (no la extracción del modelo): carga la versión archivada del ruleset, comprueba su hash y vuelve a decidir con los mismos hechos.
export function replay(payload) {
  let L;
  try { L = loadRuleset(payload.rulesetVersion); } catch (e) { return { ok: false, why: `no se pudo cargar el ruleset ${payload.rulesetVersion}: ${e.message.split('\n')[0]}` }; }
  if (L.hash !== payload.rulesetHash) return { ok: false, why: 'el hash del ruleset archivado no coincide con el registrado' };
  const out = decideWith(L, payload.facts, { asked: payload.asked ?? [], questionsAsked: payload.questionsAsked });
  const digest = decisionDigest(out);
  return { ok: digest === payload.digest, why: digest === payload.digest ? null : 'el motor da hoy otra decisión con los mismos hechos', outcome: out.outcome, ruleId: out.ruleId ?? null, digest };
}
