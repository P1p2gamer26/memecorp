// Convierte motor-reglas/casos.json (relato + hechos + lo esperado, sintéticos) en casos del banco V2 para rulesets 2.x.
// Lo esperado se traduce de motor-reglas, no se copia de salidas del motor V2. confirmados → asked; un hecho null confirmado es un «no sé».
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const V2 = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MR = resolve(process.argv[2] ?? join(V2, '..', '..', 'motor-reglas'));
const casos = JSON.parse(readFileSync(join(MR, 'casos.json'), 'utf8'));
const FACT = {
  tema: 'conflictType', subtema: 'subtype', rol: 'role', hay_violencia: 'violenceRisk', agresor_familiar: 'aggressorIsFamily',
  hay_menores: 'hasMinors', intento_conciliar: 'attemptedConciliation', cuantia_cop: 'amountCop', tiene_titulo_valor: 'hasTitleDocument',
  contrato_escrito: 'writtenLease', pretension: 'claim', ya_demandado: 'alreadySued', desalojo_de_hecho: 'lockedOut',
  canon_mensual_cop: 'monthlyRentCop', plazo_pactado_meses: 'agreedTermMonths', municipio: 'municipio',
  mutuo_acuerdo: 'mutualAgreement', propiedad_horizontal: 'isCondominium', contra_entidad_publica: 'againstPublicEntity', vendedor_es_proveedor: 'sellerIsBusiness',
};
const map = (k) => { if (!FACT[k]) throw new Error(`hecho sin mapear: ${k}`); return FACT[k]; };
const ruleId = (id) => (id === 'SIN_REGLA' ? 'NO_RULE' : id);
// Diferencias de diseño con motor-reglas, cada una con su motivo.
const E2E = {
  'MR-19': { expected: { outcome: 'ANSWER', ruleId: 'DEUDA_SIN_TITULO' }, why: 'En el relato el tema se entiende (plata prestada a un familiar); la confianza baja del caso de hechos no aplica al relato.' },
  'MR-23': { expected: { outcome: 'ANSWER', ruleId: 'DELITO' }, why: 'Los hechos del caso dicen tema «otro», pero el relato es un robo y 2.0.0 tiene la regla DELITO (Fiscalía).' },
};
const OVERRIDES = {
  'MR-19': { expected: { outcome: 'ASK', firstTurn: true, question: 'conflictType' }, why: 'V2 mide la confianza por hecho: con 0,5 ningún hecho del relato se usa y se pregunta de qué se trata, en vez de nombrar una autoridad con dudas.' },
  'MR-59': { expected: { outcome: 'ANSWER', ruleId: 'ARRIENDO_MORA_RESTITUCION' }, why: 'V2 mide la confianza por hecho con umbral 0,6 inclusive: los hechos con 0,6 se usan y la regla no pide revisión en paralelo.' },
};

const out = casos.map((c) => {
  const id = `MR-${String(c.id).padStart(2, '0')}`;
  const confirmed = (c.hechos.confirmados ?? []).map(map);
  const conf = typeof c.hechos.confianza_extraccion === 'number' ? c.hechos.confianza_extraccion : 1;
  const facts = {};
  for (const [k, v] of Object.entries(c.hechos)) {
    if (k === 'confianza_extraccion' || k === 'confirmados' || v === null) continue;
    const f = map(k);
    facts[f] = conf < 1 && !confirmed.includes(f) ? { value: v, confidence: conf } : v;
  }
  const e = c.espera;
  let expected;
  if (e.estado === 'preguntar') expected = { outcome: 'ASK', firstTurn: true, ...(e.pregunta ? { question: map(e.pregunta) } : {}) };
  else if (e.sin_autoridad || e.estado === 'sin_regla' || (!e.estado && !e.regla_id)) expected = { outcome: 'HUMAN_REVIEW' };
  else expected = { outcome: 'ANSWER', ruleId: ruleId(e.regla_id), ...(e.estado === 'remitir' ? { parallelReview: true } : {}) };
  if (expected.outcome === 'ANSWER' && e.autoridad_contiene) expected.authorityContains = e.autoridad_contiene;
  if (e.urgente !== undefined) expected.urgent = e.urgente;
  if (e.sin_antes) expected.noBefore = true;
  const o = OVERRIDES[id];
  return { id, split: 'dev', origin: 'motor-reglas/casos.json', relato: c.relato, facts, asked: confirmed, expected: o?.expected ?? expected, ...(o ? { why: o.why } : {}), ...(E2E[id] ? { expectedE2e: E2E[id].expected, whyE2e: E2E[id].why } : {}) };
});
writeFileSync(join(V2, 'bench', 'cases-motor-reglas.jsonl'), out.map((x) => JSON.stringify(x)).join('\n') + '\n');
console.log(`${out.length} casos importados`);
