// Migra las reglas ya verificadas de motor-reglas al formato V2 (legalBasis con sourceId y cita literal).
// Se corrió una vez para crear rules/rulesets/1.0.0.json; desde ahí el ruleset es el dato fuente y cada cambio crea otra versión.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const V2 = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MR = resolve(process.argv.find((a) => !a.startsWith('--') && a !== process.argv[0] && a !== process.argv[1]) ?? join(V2, '..', '..', 'motor-reglas'));
const leer = (f) => JSON.parse(readFileSync(join(MR, f), 'utf8'));
const R = leer('reglas.json');
const N = leer('normas.json');
const SRC = JSON.parse(readFileSync(join(V2, 'sources', 'index.json'), 'utf8')).sources;
const srcOf = (key) => SRC.find((s) => s.key === key) ?? null;
const salida = join(V2, 'rules', 'rulesets', '1.0.0.json');
if (existsSync(salida) && !process.argv.includes('--force')) throw new Error('1.0.0 ya existe y es inmutable: crea una versión nueva');

const FACT = {
  tema: 'conflictType', subtema: 'subtype', rol: 'role', hay_violencia: 'violenceRisk', agresor_familiar: 'aggressorIsFamily',
  hay_menores: 'hasMinors', intento_conciliar: 'attemptedConciliation', cuantia_cop: 'amountCop', tiene_titulo_valor: 'hasTitleDocument',
  contrato_escrito: 'writtenLease', pretension: 'claim', ya_demandado: 'alreadySued', desalojo_de_hecho: 'lockedOut',
  canon_mensual_cop: 'monthlyRentCop', plazo_pactado_meses: 'agreedTermMonths', municipio: 'municipio',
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
    const ch = s.channels[k];
    return { sourceId: s.sourceId, text: ch.texto, ...(ch.url ? { url: ch.url } : {}), ...(ch.telefono ? { phone: ch.telefono } : {}), quote: ch.url && ch.url !== s.url ? ch.url.replace(/^https?:\/\//, '') : ch.evidencia };
  });
}
const steps = (ruta = []) => ruta.map((p) => ({ text: p.texto, ...(p.si ? { if: p.si } : {}), legalBasis: basis(p.fundamento), channels: channels(p.canales) }));
const authority = (p) => (p.tipo === 'juez_por_cuantia' ? { type: 'by_amount', area: p.area } : { type: 'fixed', name: p.nombre });

const ELEGIDAS = {
  VIOLENCIA: 100, ARRIENDO_VIAS_DE_HECHO: 99, VIOLENCIA_NO_FAMILIAR: 98, ALIMENTOS_MENORES: 70, ALIMENTOS_ADULTOS: 69,
  DANOS_VECINOS: 61, CONVIVENCIA: 59, ARRIENDO_COBRO_CANONES: 53.2, ARRIENDO_MORA_RESTITUCION: 53.1, ARRIENDO_MORA_SIN_CONTRATO_ESCRITO: 53,
  ARRIENDO_INQUILINO_DESALOJADO: 52.5, ARRIENDO_INQUILINO_DEMANDADO: 52.4, ARRIENDO_DESALOJO_DE_HECHO: 52, ARRIENDO_RESTITUCION: 51, DEUDA_TITULO_VALOR: 41, DEUDA_SIN_TITULO: 40, DEUDA_DEMANDADO: 39.5,
};

const rules = Object.entries(ELEGIDAS).map(([id, priority]) => {
  const r = R.reglas.find((x) => x.id === id);
  const F = r.fundamento ?? {};
  const rule = {
    id, status: 'approved', priority, when: mapWhen(r.cuando),
    refines: (r.necesita ?? []).filter((f) => f !== 'hay_violencia').map(mapFact),
    authority: authority(r.puerta), amountBasis: r.cuantia === 'tenencia' ? 'tenancy' : 'claim',
    explanation: r.por_que, legalBasis: basis(F.puerta),
    ...(r.puerta.antes ? { beforeAuthority: { name: r.puerta.antes, legalBasis: basis(F.antes) } } : {}),
    previousStep: r.paso_previo ? { text: r.paso_previo, legalBasis: basis(F.paso_previo) } : null,
    steps: steps(r.ruta), urgent: Boolean(r.urgente), parallelReview: Boolean(r.remitir_siempre),
    withLawyer: Boolean(r.con_abogado || r.puerta.tipo === 'juez_por_cuantia'),
  };
  if (r.si_concilio) {
    const sf = { ...F, ...r.si_concilio.fundamento };
    rule.ifConciliated = {
      authority: authority(r.si_concilio.puerta ?? r.puerta), legalBasis: basis(sf.puerta),
      previousStep: { text: r.si_concilio.paso_previo ?? r.paso_previo, legalBasis: basis(sf.paso_previo) },
      steps: steps(r.si_concilio.ruta ?? r.ruta),
    };
  }
  return rule;
});

const ph = R.reglas.find((x) => x.id === 'CONVIVENCIA_PH');
rules.push({ id: 'CONVIVENCIA_PH', status: 'source_gap', priority: 60, when: { conflictType: 'convivencia', subtype: 'propiedad_horizontal' }, gap: 'Ley 675 de 2001 (propiedad horizontal) no está en la lista de fuentes verificadas: no se puede citar el comité de convivencia ni el reglamento.', explanation: ph.por_que });
rules.push({ id: 'NO_RULE', status: 'approved', priority: 0, when: {}, authority: { type: 'human_review' }, explanation: 'No hay una regla aprobada para este caso, así que no te indicamos una autoridad: una persona revisa tu caso.', legalBasis: [] });

const C = R.config;
const conc = srcOf('conciliacion');
const ruleset = {
  version: '1.0.0', status: 'approved', createdAt: '2026-12-13', approvedBy: 'equipo-memecorp (pendiente revisión de abogado)',
  config: {
    smmlvCop: C.smmlv_cop, smmlvYear: C.smmlv_anio, smmlvSource: 'Banco de la República, serie 15416, vía Croma (consultado 2026-12-12)',
    confidenceThreshold: 0.6, violenceThreshold: 0.3, maxQuestions: 1, reviewEtaHours: 24,
    unknownMeansFalse: ['violenceRisk', 'lockedOut'], unknownFailsRule: ['subtype'],
    protection: { fromRules: ['VIOLENCIA', 'VIOLENCIA_NO_FAMILIAR'], emergencyGapNotice: 'Si estás en peligro ahora, busca ayuda inmediata. El número de emergencias está pendiente de una fuente verificada en esta herramienta.' },
    disclaimer: C.aviso,
    referral: { text: C.canal_remision, legalBasis: basis(C.fundamento.canal_remision) },
    inPerson: { text: 'Atención presencial: la Personería de tu municipio o el consultorio jurídico gratuito de una universidad.', legalBasis: basis(['municipios.ministerio_publico', 'consultorios.definicion', 'consultorios.creacion']) },
    lawyerStep: { text: C.paso_abogado.texto, legalBasis: basis(C.paso_abogado.fundamento) },
    amountNote: { claim: C.nota_cuantia, tenancy: C.nota_cuantia_tenencia, legalBasis: basis(C.fundamento.explicacion_cuantia), tenancyLegalBasis: basis(C.fundamento.explicacion_cuantia_tenencia) },
  },
  amountTiers: { civil: R.puertas_cuantia.civil.map((t) => ({ upToSmmlv: t.hasta_smmlv, name: t.nombre, instance: t.instancia, legalBasis: basis([t.norma]) })) },
  conciliation: {
    id: 'CONCILIACION_PREVIA', status: 'approved',
    rule: 'Antes de demandar ante el juez civil en un proceso declarativo, o por alimentos, hay que intentar conciliar (requisito de procedibilidad).',
    legalBasis: basis(['conciliacion.requisito_procedibilidad', 'conciliacion.civil', 'conciliacion.familia']),
    requiredFor: ['DEUDA_SIN_TITULO', 'DANOS_VECINOS', 'ALIMENTOS_MENORES', 'ALIMENTOS_ADULTOS'],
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
    conflictType: { text: R.preguntas.tema, options: [['arriendo', 'Arriendo'], ['deuda', 'Una deuda o plata prestada'], ['alimentos', 'Cuota de alimentos'], ['convivencia', 'Vecinos o convivencia'], ['violencia', 'Me agreden o amenazan'], ['otro', 'Otra cosa']] },
    aggressorIsFamily: { text: R.preguntas.agresor_familiar, options: [[true, 'Sí'], [false, 'No']] },
    hasMinors: { text: R.preguntas.hay_menores, options: [[true, 'Sí, es para un menor de 18'], [false, 'No, es para un adulto']] },
    role: { text: R.preguntas.rol, options: [['demandante', 'Yo reclamo'], ['demandado', 'Me reclaman a mí']] },
    claim: { text: R.preguntas.pretension, options: [['cobrar', 'Que me pague'], ['restituir', 'Que me devuelva el inmueble'], ['ambas', 'Las dos cosas']] },
    writtenLease: { text: R.preguntas.contrato_escrito, options: [[true, 'Sí'], [false, 'No']] },
    hasTitleDocument: { text: R.preguntas.tiene_titulo_valor, options: [[true, 'Sí'], [false, 'No, fue de palabra o por transferencia']] },
    alreadySued: { text: R.preguntas.ya_demandado, options: [[true, 'Sí'], [false, 'No']] },
    lockedOut: { text: R.preguntas.desalojo_de_hecho, options: [[true, 'Sí'], [false, 'No']] },
    attemptedConciliation: { text: '¿Ya fuiste a una audiencia de conciliación (en un centro de conciliación, con un conciliador en equidad o en un consultorio jurídico) por este problema?', options: [[true, 'Sí'], [false, 'No']] },
    amountCop: { text: R.preguntas.cuantia_cop, options: [[1000000, 'Menos de 2 millones'], [10000000, 'Entre 2 y 70 millones'], [150000000, 'Entre 70 y 260 millones'], [300000000, 'Más de 260 millones']] },
    subtype: { text: R.preguntas.subtema, options: [['no_pago_canon', 'No me pagan el arriendo'], ['restitucion', 'Quiero que me devuelvan el inmueble'], ['desalojo_sin_orden', 'Me quieren sacar sin orden de un juez'], ['danos_materiales', 'Me causaron un daño'], ['ruido', 'Ruido u otra molestia']] },
    monthlyRentCop: { text: R.preguntas.canon_mensual_cop, options: [[800000, 'Menos de 1 millón'], [1500000, 'Entre 1 y 2 millones'], [3000000, 'Más de 2 millones']] },
    agreedTermMonths: { text: R.preguntas.plazo_pactado_meses, options: [[12, '12 meses'], [6, '6 meses'], ['indefinido', 'Sin plazo']] },
  },
  rules,
};
writeFileSync(salida, JSON.stringify(ruleset, null, 2) + '\n');
console.log(`ruleset 1.0.0: ${rules.length} reglas`);
