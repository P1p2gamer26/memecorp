// Nombres en lenguaje claro para hechos y estados. Los usan la conversación, «Consultar mi caso» y el panel de revisión.
export const HECHOS = {
  conflictType: ['Tema', { arriendo: 'arriendo', deuda: 'deuda', alimentos: 'cuota de alimentos', familia: 'familia', laboral: 'trabajo', salud: 'salud', consumo: 'una compra', convivencia: 'convivencia con vecinos', penal: 'un delito', registro_civil: 'registro civil', adulto_mayor: 'persona mayor', violencia: 'violencia', otro: 'otro tema' }],
  subtype: ['Situación', { no_pago_canon: 'no pagan el arriendo', restitucion: 'devolver el inmueble', desalojo_sin_orden: 'desalojo sin orden', danos_materiales: 'daños', ruido: 'ruido o molestias', reglamento_ph: 'reglamento del conjunto', divorcio: 'divorcio', custodia_visitas: 'custodia o visitas', union_marital: 'unión marital', sociedad_patrimonial: 'bienes de la pareja', paternidad: 'paternidad', sucesion: 'herencia', financiero: 'banco o entidad financiera', producto_defectuoso: 'producto defectuoso', despido_embarazo: 'despido en embarazo', cambio_nombre: 'cambio de nombre', abandono: 'abandono', otro: 'otra situación' }],
  mutualAgreement: ['Los dos están de acuerdo'], isCondominium: ['Conjunto o edificio con administración'], againstPublicEntity: ['Es contra una entidad pública'], sellerIsBusiness: ['Vendió una tienda o empresa'],
  role: ['Tu papel', { demandante: 'reclamas', demandado: 'te reclaman' }],
  violenceRisk: ['Hay violencia o amenazas'], aggressorIsFamily: ['Quien agrede es de la familia'], hasMinors: ['Hay menores de edad'],
  attemptedConciliation: ['Ya intentaste conciliar'], hasTitleDocument: ['Hay letra, pagaré o documento firmado'], writtenLease: ['Hay contrato escrito'],
  alreadySued: ['Ya te demandaron'], lockedOut: ['Ya te sacaron o no te dejan entrar'],
  claim: ['Lo que quieres', { cobrar: 'cobrar', restituir: 'que te devuelvan el inmueble', ambas: 'las dos cosas' }],
  amountCop: ['Monto'], monthlyRentCop: ['Arriendo mensual'], agreedTermMonths: ['Plazo pactado (meses)'], municipio: ['Municipio'],
};

const pesos = (n) => '$' + Math.round(n).toLocaleString('es-CO');
export const nombreHecho = (k) => HECHOS[k]?.[0] ?? k;
export const valorHecho = (k, v) => (typeof v === 'boolean' ? (v ? 'sí' : 'no') : HECHOS[k]?.[1]?.[v] ?? (/Cop$/.test(k) && typeof v === 'number' ? pesos(v) : String(v)));

export const ESTADOS = { PENDING_REVIEW: 'Recibido: en espera de una persona', IN_REVIEW: 'Una persona lo está revisando', RESOLVED: 'Resuelto', REFERRED: 'Remitido a atención presencial' };
export const ESTADO_CORTO = { PENDING_REVIEW: 'Pendiente', IN_REVIEW: 'En revisión', RESOLVED: 'Resuelto', REFERRED: 'Remitido' };
export const CANAL = { whatsapp: 'WhatsApp', llamada: 'llamada', correo: 'correo', presencial: 'atención en persona' };
