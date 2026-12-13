// Crea rules/rulesets/2.0.0.json desde motor-reglas (reglas 2.0.0 · normas 1.1.0): todas las reglas activas, solo hoja de ruta con cita por paso, hasta 5 preguntas.
// Corre una vez; desde ahí el ruleset es el dato fuente y cada cambio crea otra versión. 1.0.x quedan intactas para el replay.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const V2 = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MR = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? join(V2, '..', '..', 'motor-reglas'));
const leer = (f) => JSON.parse(readFileSync(join(MR, f), 'utf8'));
const R = leer('reglas.json');
const N = leer('normas.json');
const WEB = leer('fuentes-web.json');
const SRC = JSON.parse(readFileSync(join(V2, 'sources', 'index.json'), 'utf8')).sources;
const srcOf = (key) => SRC.find((s) => s.key === key) ?? null;
const VERSION = '2.0.0';
const salida = join(V2, 'rules', 'rulesets', `${VERSION}.json`);
if (existsSync(salida) && !process.argv.includes('--force')) throw new Error(`${VERSION} ya existe y es inmutable: crea una versión nueva`);
if (R.version !== '2.0.0') throw new Error(`se esperaba motor-reglas 2.0.0 y hay ${R.version}`);

const FACT = {
  tema: 'conflictType', subtema: 'subtype', rol: 'role', hay_violencia: 'violenceRisk', agresor_familiar: 'aggressorIsFamily',
  hay_menores: 'hasMinors', intento_conciliar: 'attemptedConciliation', cuantia_cop: 'amountCop', tiene_titulo_valor: 'hasTitleDocument',
  contrato_escrito: 'writtenLease', pretension: 'claim', ya_demandado: 'alreadySued', desalojo_de_hecho: 'lockedOut',
  canon_mensual_cop: 'monthlyRentCop', plazo_pactado_meses: 'agreedTermMonths', municipio: 'municipio',
  mutuo_acuerdo: 'mutualAgreement', propiedad_horizontal: 'isCondominium', contra_entidad_publica: 'againstPublicEntity', vendedor_es_proveedor: 'sellerIsBusiness',
};
const mapFact = (k) => { if (!FACT[k]) throw new Error(`hecho sin mapear: ${k}`); return FACT[k]; };
const mapWhen = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [mapFact(k), v]));

const refStr = (x) => (typeof x === 'string' ? x : `${x.norma}.${x.art}`);
function basis(refs = []) {
  const out = [];
  for (const ref of [...new Set(refs.map(refStr))]) {
    const [k, art] = ref.split('.');
    const a = N[k]?.anclas?.[art];
    const s = srcOf(k);
    if (!a || !s) throw new Error(`sin ancla o sin fuente: ${ref}`);
    for (const quote of a.dice) out.push({ sourceId: s.sourceId, norm: N[k].cita, article: String(a.articulo), articleLabel: N[k].articulos?.[art] ?? `art. ${a.articulo}`, quote, ...(a.cruza ? { crossNext: true } : {}) });
  }
  return out;
}
function channels(list = []) {
  return list.map((c) => {
    const [w, k] = c.split('.');
    const s = srcOf(w);
    const ch = s?.channels?.[k];
    if (!ch) throw new Error(`canal sin fuente verificada: ${c} (${WEB[w]?.entidad ?? '?'})`);
    return { sourceId: s.sourceId, text: ch.texto, ...(ch.url ? { url: ch.url } : {}), ...(ch.telefono ? { phone: ch.telefono } : {}), quote: ch.url && ch.url !== s.url ? ch.url.replace(/^https?:\/\//, '') : ch.evidencia };
  });
}
const steps = (ruta = []) => ruta.map((p) => {
  if (!p.fundamento?.length) throw new Error(`paso sin cita: ${p.texto.slice(0, 60)}`);
  return { text: p.texto, ...(p.si ? { if: p.si } : {}), legalBasis: basis(p.fundamento), channels: channels(p.canales) };
});
function authority(p, F) {
  const extra = {
    ...(p.antes ? { before: { name: p.antes, legalBasis: basis(F.antes) } } : {}),
    ...(p.siguiente ? { next: { name: p.siguiente.nombre, legalBasis: basis(F.siguiente) } } : {}),
  };
  if (p.tipo === 'juez_por_cuantia') return { type: 'by_amount', area: p.area, ...extra };
  if (p.tipo === 'sin_regla') return { type: 'human_review' };
  return { type: 'fixed', name: p.nombre, ...extra };
}

const activas = R.reglas.filter((r) => r.activa !== false);
const vistos = new Map();
for (const r of activas) vistos.set(r.prioridad, (vistos.get(r.prioridad) ?? 0) + 1);
const usados = new Map();
const prioridad = (p) => { const n = vistos.get(p); const i = usados.get(p) ?? 0; usados.set(p, i + 1); return n > 1 ? Math.round((p + 0.1 * (n - 1 - i)) * 10) / 10 : p; };

const rules = activas.map((r) => {
  const F = r.fundamento ?? {};
  if (r.por_que || r.paso_previo) throw new Error(`${r.id}: trae por_que o paso_previo`);
  const id = r.id === 'SIN_REGLA' ? 'NO_RULE' : r.id;
  const rule = {
    id, status: 'approved', priority: prioridad(r.prioridad), when: mapWhen(r.cuando),
    refines: (r.necesita ?? []).map(mapFact),
    ...(r.preguntar_si_nulo ? { askIfUnknown: r.preguntar_si_nulo.map(mapFact) } : {}),
    authority: authority(r.puerta, F), amountBasis: r.cuantia === 'tenencia' ? 'tenancy' : 'claim',
    legalBasis: basis(F.puerta), steps: steps(r.ruta), confidence: r.confianza,
    urgent: Boolean(r.urgente), parallelReview: Boolean(r.remitir_siempre) && r.puerta.tipo !== 'sin_regla',
    withLawyer: Boolean(r.con_abogado || r.puerta.tipo === 'juez_por_cuantia'),
  };
  if (r.si_concilio) {
    const sf = { ...F, ...r.si_concilio.fundamento };
    rule.ifConciliated = { authority: authority(r.si_concilio.puerta ?? r.puerta, sf), legalBasis: basis(sf.puerta), steps: steps(r.si_concilio.ruta ?? r.ruta) };
  }
  return rule;
});
const ph = R.reglas.find((x) => x.id === 'CONVIVENCIA_PH');
if (ph?.activa === false) rules.push({ id: 'CONVIVENCIA_PH', status: 'retired', priority: ph.prioridad, when: mapWhen(ph.cuando), gap: 'Ley 675 de 2001 (propiedad horizontal) no está en la lista de fuentes verificadas: no se cita el comité de convivencia; el caso sigue por la regla general de convivencia.' });

const C = R.config;
const conc = srcOf('conciliacion');
const P = R.preguntas;
const yn = [[true, 'Sí'], [false, 'No']];
const tiers = (area) => R.puertas_cuantia[area].map((t) => ({ upToSmmlv: t.hasta_smmlv, name: t.nombre, instance: t.instancia, legalBasis: basis([t.norma]) }));
const citaPasos = (r, ref) => [...r.steps, ...(r.ifConciliated?.steps ?? [])].some((s) => s.legalBasis.some((b) => b.quote && basis([ref]).some((x) => x.quote === b.quote)));
const requiredFor = rules.filter((r) => r.status === 'approved' && citaPasos(r, 'conciliacion.cumplido')).map((r) => r.id);
const exentas = ['ARRIENDO_MORA_RESTITUCION', 'ARRIENDO_MORA_SIN_CONTRATO_ESCRITO', 'ARRIENDO_RESTITUCION', 'DEUDA_TITULO_VALOR', 'ARRIENDO_COBRO_CANONES'];

const ruleset = {
  version: VERSION, status: 'approved', createdAt: R.fecha, approvedBy: 'equipo-memecorp (pendiente revisión de abogado)',
  origin: { from: 'motor-reglas', reglasVersion: R.version, normasVersion: R.normas_version },
  config: {
    smmlvCop: C.smmlv_cop, smmlvYear: C.smmlv_anio, smmlvSource: 'Banco de la República, serie 15416, vía Croma (consultado 2026-12-12)',
    confidenceThreshold: C.umbral_confianza, violenceThreshold: 0.3, maxQuestions: C.max_preguntas_total, reviewEtaHours: 24,
    unknownMeansFalse: ['violenceRisk', 'againstPublicEntity'], unknownFailsRule: ['subtype'], classification: ['conflictType', 'role', 'subtype'],
    protection: { fromRules: ['VIOLENCIA', 'VIOLENCIA_NO_FAMILIAR'], emergencyGapNotice: 'Si estás en peligro ahora, busca ayuda inmediata. El número de emergencias está pendiente de una fuente verificada en esta herramienta.' },
    disclaimer: C.aviso,
    referral: { text: C.canal_remision, legalBasis: basis(C.fundamento.canal_remision) },
    inPerson: { text: 'Atención presencial: la Personería de tu municipio o el consultorio jurídico gratuito de una universidad.', legalBasis: basis(['municipios.ministerio_publico', 'consultorios.definicion', 'consultorios.creacion']) },
    lawyerStep: { text: C.paso_abogado.texto, legalBasis: basis(C.paso_abogado.fundamento) },
    lawyerDefenseStep: { text: C.paso_abogado_defensa.texto, legalBasis: basis(C.paso_abogado_defensa.fundamento) },
    amountNote: {
      claim: C.nota_cuantia, tenancy: C.nota_cuantia_tenencia, byArea: C.nota_cuantia_por_area ?? {},
      legalBasis: basis(C.fundamento.explicacion_cuantia), tenancyLegalBasis: basis(C.fundamento.explicacion_cuantia_tenencia),
      byAreaLegalBasis: Object.fromEntries(Object.keys(R.puertas_cuantia).filter((a) => C.fundamento[`explicacion_cuantia_${a}`]).map((a) => [a, basis(C.fundamento[`explicacion_cuantia_${a}`])])),
    },
  },
  amountTiers: Object.fromEntries(Object.keys(R.puertas_cuantia).map((a) => [a, tiers(a)])),
  conciliation: {
    id: 'CONCILIACION_PREVIA', status: 'approved',
    rule: 'Antes de demandar ante el juez en un proceso declarativo civil o de familia, hay que intentar conciliar (requisito de procedibilidad).',
    legalBasis: basis(['conciliacion.requisito_procedibilidad', 'conciliacion.civil', 'conciliacion.familia']),
    requiredFor: requiredFor.filter((id) => !exentas.includes(id)),
    fulfilled: { when: { attemptedConciliation: true }, text: 'Si ya fuiste a la audiencia y no hubo acuerdo, o la otra parte no fue, el requisito está cumplido.', legalBasis: basis(['conciliacion.cumplido']) },
    exceptions: [
      { id: 'RESTITUCION_INMUEBLE', appliesTo: ['ARRIENDO_MORA_RESTITUCION', 'ARRIENDO_MORA_SIN_CONTRATO_ESCRITO', 'ARRIENDO_RESTITUCION'], text: 'Para pedir que te devuelvan el inmueble arrendado no es obligatorio conciliar.', legalBasis: basis(['conciliacion.restitucion_no_requisito']) },
      { id: 'PROCESO_EJECUTIVO', appliesTo: ['DEUDA_TITULO_VALOR', 'ARRIENDO_COBRO_CANONES'], text: 'El requisito es para los procesos declarativos; con un documento que presta mérito ejecutivo se cobra directamente.', legalBasis: basis(['conciliacion.civil', 'cgp.titulo_ejecutivo']) },
      { id: 'MEDIDAS_CAUTELARES', appliesTo: '*', text: 'Si pides medidas cautelares, puedes acudir directamente al juez.', legalBasis: [{ sourceId: conc.sourceId, norm: N.conciliacion.cita, article: '67', articleLabel: 'art. 67 parágrafo 3', quote: 'cuando se solicite la práctica de medidas cautelares se podrá acudir directamente al juez, sin necesidad de agotar la conciliación prejudicial como requisito de procedibilidad' }] },
      { id: 'PARADERO_DESCONOCIDO', appliesTo: '*', text: 'Si declaras bajo juramento que no conoces dónde vive o trabaja la otra persona, puedes demandar sin conciliar.', legalBasis: [{ sourceId: conc.sourceId, norm: N.conciliacion.cita, article: '67', articleLabel: 'art. 67 parágrafo 2', quote: 'el demandante bajo juramento declare que no conoce el domicilio, el lugar de habitación o el lugar de trabajo del demandado' }] },
    ],
    sourceGaps: ['Excepción a la conciliación por violencia intrafamiliar: no aparece en el texto guardado de la Ley 2220 de 2022; no se afirma.'],
  },
  questions: {
    conflictType: { text: P.tema, options: [['arriendo', 'Arriendo'], ['deuda', 'Una deuda o plata prestada'], ['alimentos', 'Cuota de alimentos'], ['familia', 'Mi familia (divorcio, custodia, herencia…)'], ['laboral', 'Mi trabajo'], ['salud', 'Salud o EPS'], ['consumo', 'Una compra'], ['convivencia', 'Vecinos o convivencia'], ['penal', 'Un delito (robo, estafa…)'], ['otro', 'Otra cosa']] },
    subtype: {
      text: P.subtema, byType: { arriendo: R.preguntas_por_tema.arriendo.subtema },
      options: [['otro', 'Otra cosa']],
      optionsByType: {
        arriendo: [['no_pago_canon', 'No me pagan el arriendo'], ['restitucion', 'Quiero que me devuelvan el inmueble'], ['desalojo_sin_orden', 'Me quieren sacar sin orden de un juez'], ['otro', 'Otra cosa (depósito, reparaciones…)']],
        familia: [['divorcio', 'Divorcio'], ['custodia_visitas', 'Custodia o visitas de los hijos'], ['union_marital', 'Unión marital o bienes de la pareja'], ['paternidad', 'Que reconozcan a un hijo'], ['sucesion', 'Una herencia'], ['otro', 'Otra cosa']],
        convivencia: [['danos_materiales', 'Me causaron un daño'], ['reglamento_ph', 'El reglamento del conjunto o edificio'], ['ruido', 'Ruido u otra molestia'], ['otro', 'Otra cosa']],
        deuda: [['financiero', 'Con un banco o entidad financiera'], ['otro', 'Con una persona o un negocio']],
        consumo: [['producto_defectuoso', 'Un producto salió malo'], ['otro', 'Otra cosa']],
        laboral: [['despido_embarazo', 'Me despidieron estando embarazada'], ['otro', 'Otra cosa (liquidación, salario…)']],
        registro_civil: [['cambio_nombre', 'Cambiarme el nombre'], ['otro', 'Otra cosa']],
        adulto_mayor: [['abandono', 'Una persona mayor está abandonada'], ['otro', 'Otra cosa']],
      },
    },
    role: { text: P.rol, options: [['demandante', 'Yo reclamo'], ['demandado', 'Me reclaman a mí']] },
    violenceRisk: { text: P.hay_violencia, byType: { arriendo: R.preguntas_por_tema.arriendo.hay_violencia }, options: yn },
    aggressorIsFamily: { text: P.agresor_familiar, byType: { arriendo: R.preguntas_por_tema.arriendo.agresor_familiar }, options: yn },
    hasMinors: { text: P.hay_menores, options: [[true, 'Sí, es para un menor de 18'], [false, 'No, es para un adulto']] },
    claim: { text: P.pretension, options: [['cobrar', 'Que me pague'], ['restituir', 'Que me devuelva el inmueble'], ['ambas', 'Las dos cosas']] },
    writtenLease: { text: P.contrato_escrito, options: yn },
    hasTitleDocument: { text: P.tiene_titulo_valor, options: [[true, 'Sí'], [false, 'No, fue de palabra o por transferencia']] },
    alreadySued: { text: P.ya_demandado, options: yn },
    lockedOut: { text: P.desalojo_de_hecho, options: yn },
    mutualAgreement: { text: P.mutuo_acuerdo, options: yn },
    isCondominium: { text: P.propiedad_horizontal, options: yn },
    againstPublicEntity: { text: '¿El problema es con una entidad pública (una alcaldía, un ministerio, una oficina del Estado)?', options: yn },
    sellerIsBusiness: { text: P.vendedor_es_proveedor, options: [[true, 'Sí, una tienda o empresa'], [false, 'No, una persona particular']] },
    attemptedConciliation: { text: '¿Ya fuiste a una audiencia de conciliación (en un centro de conciliación, con un conciliador en equidad o en un consultorio jurídico) por este problema?', options: yn },
    amountCop: { text: P.cuantia_cop, options: [[1000000, 'Menos de 2 millones'], [10000000, 'Entre 2 y 70 millones'], [150000000, 'Entre 70 y 260 millones'], [300000000, 'Más de 260 millones']] },
    monthlyRentCop: { text: P.canon_mensual_cop, options: [[800000, 'Menos de 1 millón'], [1500000, 'Entre 1 y 2 millones'], [3000000, 'Más de 2 millones']] },
    agreedTermMonths: { text: P.plazo_pactado_meses, options: [[12, '12 meses'], [6, '6 meses'], ['indefinido', 'Sin plazo']] },
  },
  rules,
};
writeFileSync(salida, JSON.stringify(ruleset, null, 2) + '\n');
console.log(`ruleset ${VERSION}: ${rules.filter((r) => r.status === 'approved').length} reglas aprobadas; conciliación previa en ${ruleset.conciliation.requiredFor.join(', ')}`);
