// Convierte motor-reglas/casos.json (relato + hechos + regla esperada, sintéticos) en casos del banco V2.
// La expectativa se traduce por regla, no copiando salidas del motor V2: regla migrada → esa regla; regla no migrada → HUMAN_REVIEW.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const V2 = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MR = resolve(process.argv[2] ?? join(V2, '..', '..', 'motor-reglas'));
const casos = JSON.parse(readFileSync(join(MR, 'casos.json'), 'utf8'));
const rs = JSON.parse(readFileSync(join(V2, 'rules', 'rulesets', '1.0.0.json'), 'utf8'));
const migradas = new Set(rs.rules.filter((r) => r.status === 'approved').map((r) => r.id));
const FACT = {
  tema: 'conflictType', subtema: 'subtype', rol: 'role', hay_violencia: 'violenceRisk', agresor_familiar: 'aggressorIsFamily',
  hay_menores: 'hasMinors', intento_conciliar: 'attemptedConciliation', cuantia_cop: 'amountCop', tiene_titulo_valor: 'hasTitleDocument',
  contrato_escrito: 'writtenLease', pretension: 'claim', ya_demandado: 'alreadySued', desalojo_de_hecho: 'lockedOut',
  canon_mensual_cop: 'monthlyRentCop', plazo_pactado_meses: 'agreedTermMonths', municipio: 'municipio',
};
// Diferencias de diseño explícitas con la V1, cada una con su motivo.
const OVERRIDES = {
  'MR-62': { outcome: 'ANSWER', ruleId: 'ARRIENDO_MORA_RESTITUCION', why: 'V2: agotada la única pregunta, la autoridad (juez civil) es cierta; falta solo el tramo por cuantía y se muestra la tabla de tramos con su norma.' },
};
OVERRIDES['MR-22'] = { outcome: 'ANSWER', ruleId: 'DEUDA_SIN_TITULO', why: 'V2: no saber si concilió no cambia la autoridad; la respuesta explica el requisito y cuándo se entiende cumplido (Ley 2220 arts. 68 y 70).' };
const TEMAS = new Set(['arriendo', 'deuda', 'alimentos', 'convivencia', 'violencia']);

const out = casos.map((c) => {
  const facts = {};
  for (const [k, v] of Object.entries(c.hechos)) {
    if (k === 'confianza_extraccion' || v === null) continue;
    if (!FACT[k]) continue;
    facts[FACT[k]] = k === 'tema' && !TEMAS.has(v) ? 'otro' : v;
  }
  const id = `MR-${String(c.id).padStart(2, '0')}`;
  const ruleOk = migradas.has(c.espera.regla_id);
  let expected;
  if (!ruleOk) expected = { outcome: 'HUMAN_REVIEW' };
  else if (c.espera.estado === 'preguntar') expected = { outcome: 'ASK', firstTurn: true };
  else if (c.espera.sin_autoridad) expected = { outcome: 'HUMAN_REVIEW' };
  else expected = { outcome: 'ANSWER', ruleId: c.espera.regla_id, ...(c.espera.autoridad_contiene ? { authorityContains: c.espera.autoridad_contiene } : {}) };
  if (OVERRIDES[id]) expected = OVERRIDES[id];
  return { id, split: 'dev', origin: 'motor-reglas/casos.json', relato: c.relato, facts, questionsAsked: c.hechos.confirmados?.length ? 1 : 0, expected };
});
writeFileSync(join(V2, 'bench', 'cases-motor-reglas.jsonl'), out.map((x) => JSON.stringify(x)).join('\n') + '\n');
console.log(`${out.length} casos importados`);
