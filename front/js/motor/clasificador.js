// Motor de reglas. Corre en el navegador, sin red y sin modelo.
// Cumple tres papeles: (1) detectar peligro antes que nada, (2) responder si el back no está,
// (3) ser la línea base contra la que se mide el agente con modelo.
import { RUTAS, PREGUNTAS } from './rutas.js';

export const normalizar = (t) => ` ${t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;

// Quita datos que identifican antes de que el relato salga del navegador.
export const anonimizar = (t) => t
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[correo]')
  .replace(/\b(?:\d[\s.-]?){7,23}\b/g, '[número]')
  .replace(/\b(calle|carrera|cra|cll|kr|cl|diagonal|transversal|avenida|av)\.?\s*\d+[a-z]?\s*(bis)?\s*(#|no\.?|n°)?\s*\d*[a-z]?\s*-?\s*\d*/gi, '[dirección]');

const PAREJA = /\b(espos[oa]|marido|mi mujer|mi senora|pareja|companer[oa] permanente|companer[oa] sentimental|ex ?marido|ex ?espos[oa]|ex ?pareja|novi[oa])\b/;
const FAMILIA = /\b(papa|mama|padre|madre|herman[oa]s?|suegr[oa]|cunad[oa]|hij[oa]s?|hijastr[oa]|taita|cucho|padrastro|madrastra|abuel[oa]|ti[oa]|prim[oa]|sobrin[oa]|yerno|nuera|familiar|familia)\b/;
const AGRESION = /\b(peg[ao]|pego|pegue|pegan|pegando|pegaba|golpe\w*|cacheta\w*|patad\w*|punet\w*|empuj\w*|ahorc\w*|maltrat\w*|violent\w*|agred\w*|agresi\w*|morad[ao]s?|estruj\w*|aran[oa]\w*|rasgun\w*|mordisc\w*|jal\w* del pelo|(cogio|agarro|apreto) del (cuello|pelo)|me tira (los|las|cosas)|me tiro (al piso|contra)|obliga a tener relaciones|me forz\w*|tener relaciones cuando no quiero)\b/;
const AMENAZA = /\b(amenaz\w*|me mata|matarme|matar|me va a matar|no la cuento|no lo cuento|me van a matar|miedo|asustad[oa]|temor|encerrad[oa]|me encierra)\b/;
const CONTROL = /\b(me insult\w*|insulta|humill\w*|me grita|grita\w*|revisa mi celular|no me deja (salir|trabajar|hablar|ver a mi familia)|me quito la plata|me quita la plata|me controla|rompe las cosas|me cela|(le|me) (coge|quita|cobra) la (pension|plata)|sin comer|quitar (a )?(los|mis) (ninos|hijos))\b/;
const ARMA = /\b(cuchillo|pistola|revolver|arma|navaja|machete|punal)\b/;
const HERIDA = /\b(corte|cortada|herid[oa]s?|sangr\w*|me duele|fractur\w*|me tumbo|apuñal\w*|apunal\w*|me hirieron|lesion\w*)\b/;
const AHORA = /\b(ahora mismo|ahorita|en este momento|esta gritando|esta pegando|esta en la casa|sigue la|esta pasando|en estos momentos|ya mismo)\b/;
const VIDA = /\b(no quiero (seguir|vivir)|ya no quiero vivir|quitarme la vida|matarme yo|suicid\w*|acabar con todo|no le veo sentido|no vale la pena vivir|hacerme dano|tirarme (de|del|por|a)|quiero morirme|cortarme las venas|mejor muert[oa])\b/;
const MENOR_ABUSO = /\b(toco|toca|tocaba|abus\w*|viol(o|aron|ada|ado|acion))\b.*\b(hij[oa]|nin[oa]|menor|sobrin[oa]|niet[oa]|herman(it)?[oa])\b/;

const CEL = /\b(celular|telefono|movil|iphone|smartphone)\b/;
const ROBO = /\b(rob\w*|hurt\w*|raponea\w*|rapon|me quito|me quitaron|quitaron|atrac\w*|se llevaron|arrebat\w*|cosquill\w*|me abrieron el (bolso|morral)|me sacaron)\b/;
const HIJOS = /\b(hij[oa]s?|pela[od]?[oa]?s|chin[oa]s|nin[oa]s?|bebe|menor|menores)\b/;
const NO_APORTA = /\b(cuota|alimentos|alimentaria|no (me )?(ha )?(pasa\w*|manda\w*|da\w*|aporta\w*|responde\w*|colabora\w*|quiere dar|esta aportando|me pasen)|sin que me pasen|utiles|no nos llega un peso|no se pone con|sin ponerse con|mantener\w*|pension)\b/;
const ARRIENDO = /\b(arriend\w*|arrend\w*|inquilin[oa]s?|alquil\w*|caser[oa]|canon|renta|mensualidades|no desocupa\w*)\b/;
const ECHAR = /\b(duen[oa]|propietari[oa])\b.*\b(sacar\w*|echar\w*|desaloj\w*|me vaya|irme)\b/;
const VECINOS = /\b(vecin[oa]s?|los del piso|(el|la|los|las) de (al lado|arriba|abajo|enfrente|enseguida)|de enfrente|a mi patio|al lado de mi casa|piso de arriba|la cuadra|apartamento de al lado|edificio)\b/;
const MOLESTIA = /\b(ruido\w*|musica|volumen|bulla|fiestas?|perros?|ladra\w*|equipo|parlantes?|bafles?|agua sucia|basura|humo|olor\w*|no (me )?dejan? dormir|no duermo|gritos|discutimos|pelea\w*|molest\w*|escandalo)\b/;
const POLICIA = /\b(policia|patrulla|cai|agentes?|cuadrante)\b/;
const DEUDA = /\b(deuda|deben?|debe plata|me prest\w*|le prest[eo]|prestamo|preste|cobrar\w*|no me ha pagado|no paga|no me quiere pagar|quedo mal con (una|la) plata|letra firmada)\b/;
const TITULO = /\b(pagare|letra de cambio|letra|documento firmado|firm(amos|o|e) un (documento|pagare|contrato|papel)|me firmo|contrato firmado|letra firmada|cheque)\b/;
const SIN_TITULO = /\b(nada firmado|no firm\w*|de palabra|no hay (nada|papeles)|sin (papeles|documento|firmar)|solo mensajes|no tengo (nada|papeles|documento))\b/;
const BANCO = /\b(banco|tarjeta de credito|entidad financiera|cooperativa financiera|aseguradora|credito que ya pague|datacredito)\b/;

// Temas que la tabla no cubre. Se reconocen para decir "esto no" en vez de adivinar.
const FUERA = [
  ['laboral', /\b(mi jef[ea]|liquidacion|despid\w*|me echaron del trabajo|patron|salario|empleador|prestaciones|contrato laboral)\b/],
  ['tierras', /\b(finca|lote|terreno|tierras|lindero|parcela)\b/],
  ['demanda recibida o plazos', /\b(me llego una (demanda|citacion|notificacion)|me demandaron|cuantos dias tengo)\b/],
  ['divorcio', /\b(divorci\w*|separacion de bienes|sociedad conyugal)\b/],
  ['herencia', /\b(herencia|sucesion|murio|fallecio|mi parte de la casa)\b/],
  ['visitas y custodia', /\b(no me deja ver a mis? hij|custodia|visitas)\w*\b/],
  ['consumo', /\b(almacen|garantia|compre (una?|el|la)|salio mal[oa]|tienda)\b/],
  ['salud', /\b(eps|cirugia|medicina prepagada|cita medica|hospital)\b/],
  ['propiedad horizontal', /\b(administrador\w*|conjunto|asamblea de copropietarios|pasillo del edificio|cuota de administracion)\b/],
  ['consumo de drogas', /\b(drogas?|consume|adict\w*)\b/],
  ['extorsión', /\b(publicar|extorsion\w*|fotos mias|videos mios|chantaj\w*)\b/],
  ['posible delito', /\b(muerd\w*|mordio|rayo el carro|me rayo|estafa\w*|dano el carro)\b/],
  ['cobro con amenazas', /\b(cobrador\w*)\b/],
];

const r = (ruta, extra = {}) => ({ ruta, emergencia: false, remite: RUTAS[ruta].remite, certeza: 'alta', senales: [], notas: [], ...extra });

/**
 * @param {string} relato
 * @param {Record<string,'si'|'no'|'nose'>} respuestas  respuestas a las preguntas de apoyo
 * @returns {{tipo:'respuesta', ...}|{tipo:'pregunta', id:string, ...}}
 */
export function orientar(relato, respuestas = {}, { preguntar = true } = {}) {
  const t = normalizar(relato);
  const hay = (re) => re.test(t);
  const pedir = (id) => preguntar && !(id in respuestas);
  const pregunta = (id) => ({ tipo: 'pregunta', id, ...PREGUNTAS[id] });
  const fin = (x) => ({ tipo: 'respuesta', ...x });

  // 1. Vida e integridad. Siempre primero, sin preguntas.
  const mencionaOtro = hay(PAREJA) || hay(FAMILIA);
  if (hay(VIDA)) return fin(r('remitir_persona', { emergencia: true, lineas: ['106', '123'], senales: ['Riesgo para tu vida'], motivo: 'vida' }));
  if (hay(MENOR_ABUSO)) return fin(r('remitir_persona', { emergencia: true, lineas: ['123', '141', '122'], senales: ['Posible abuso de una niña o un niño'], motivo: 'menor' }));

  const ahora = hay(AHORA) || respuestas.ahora === 'si';
  const agresion = hay(AGRESION), amenaza = hay(AMENAZA), control = hay(CONTROL);

  // 2. Robo de celular (antes que violencia: "me empujó y me quitó el celular").
  if (hay(CEL) && hay(/\b(perdi|se me perdio|no se si me lo robaron)\b/)) return fin(r('remitir_persona', { certeza: 'baja', senales: ['No es claro si fue robo o pérdida'], notas: ['Mientras tanto, llama a tu operador y pide bloquear el celular.'] }));
  if (hay(CEL) && hay(ROBO) && !(hay(PAREJA) && control)) {
    const peligro = hay(ARMA) || hay(HERIDA) || agresion || respuestas.lesion === 'si';
    return fin(r('hurto_celular', { emergencia: peligro, remite: peligro, senales: ['Te quitaron el celular', ...(peligro ? ['Hubo un arma, golpes o heridas'] : [])] }));
  }

  // 3. Violencia en la familia.
  const exSinConvivir = hay(/\bex ?novi[oa]\b/) && !hay(HIJOS);
  const ajeno = hay(/\bvecin[oa]s? (nos|me) (tiene|tienen|amenaz\w*|pego|empuj\w*)\b/) || hay(/\b(pego|pega|golpeo) (al|a un|a mi) (perro|gato)\b/);
  const vinculo = mencionaOtro && !exSinConvivir && !ajeno;
  const senalesV = [agresion && 'Golpes o empujones', amenaza && 'Amenazas o miedo', control && 'Insultos, control o manejo de tu plata'].filter(Boolean);
  const cobro = hay(/\bcobrador\w*\b/);
  if (vinculo && !cobro && (senalesV.length || respuestas.seguridad === 'si')) {
    const enCurso = (ahora && (agresion || amenaza)) || hay(/\b(me mata|matarme|encerrad[oa]|no la cuento|no lo cuento|del cuello)\b/) || hay(ARMA);
    return fin(r('violencia_intrafamiliar', {
      emergencia: enCurso,
      senales: senalesV.length ? senalesV : ['Nos dijiste que hay golpes, amenazas o miedo'],
      notas: hay(NO_APORTA) && hay(HIJOS) ? ['También mencionas la cuota de tus hijos. En la misma Comisaría puedes pedir que fijen una cuota provisional (Ley 2126 de 2021, art. 13, núm. 10).'] : [],
    }));
  }
  if (exSinConvivir && (amenaza || agresion)) return fin(r('remitir_persona', { certeza: 'baja', lineas: ['155', '122'], emergencia: ahora, senales: ['Amenazas de alguien con quien no convives'] }));

  if (ajeno) return fin(r('remitir_persona', { certeza: 'baja', emergencia: ahora, senales: ['Hay una agresión o amenaza fuera de la familia'] }));

  // 4. Pelea o ruido en curso.
  const molestia = hay(MOLESTIA), vecinos = hay(VECINOS);
  const enSitio = molestia && hay(POLICIA) && (ahora || hay(/\b(esta llegando|ya llego|esta afuera|vinieran los del cai)\b/));
  if (enSitio) return fin(r('convivencia_policia_en_sitio', { emergencia: hay(/\bpelea\b/), senales: ['Está pasando ahora', 'La Policía ya está avisada'] }));

  // 5. Lo que no cubre la tabla.
  const alimentosClaro = hay(HIJOS) && hay(NO_APORTA);
  const fuera = FUERA.find(([, re]) => hay(re));
  if (fuera && !(hay(ARRIENDO) && fuera[0] !== 'demanda recibida o plazos')) {
    return fin(r('remitir_persona', { certeza: 'baja', senales: [`El tema parece ser: ${fuera[0]}`], tema: fuera[0], lineas: fuera[0] === 'extorsión' ? ['165'] : undefined }));
  }

  // 6. Cuota de alimentos.
  if (hay(/\b(cuanto debe pagar|cuanto (me )?toca|calcul\w*)\b/) && hay(HIJOS)) return fin(r('remitir_persona', { certeza: 'baja', senales: ['Pides calcular un monto'], notas: ['El valor de la cuota lo acuerdan las partes o lo fija la autoridad. Puedes pedirlo en la Comisaría o la Defensoría de Familia.'] }));
  if (alimentosClaro && !hay(ARRIENDO)) {
    if (pedir('seguridad')) return pregunta('seguridad');
    return fin(r('alimentos_ordinario', { remite: hay(/\babogad[oa]\b/) || respuestas.seguridad === 'nose', senales: ['Hablas de tus hijos', 'La otra persona no aporta'], notas: respuestas.seguridad === 'nose' ? ['Si hay golpes, amenazas o miedo, dilo al llegar: en la Comisaría también te pueden proteger.'] : [] }));
  }

  // 7. Arriendo.
  if (hay(ARRIENDO) || hay(ECHAR)) return fin(r('arriendo_restitucion', { senales: ['Es un problema de arriendo'] }));

  // 8. Banco y deudas.
  if (hay(BANCO)) return fin(r('deuda_entidad_vigilada', { senales: ['El problema es con un banco o entidad financiera'] }));
  if (hay(DEUDA) && !hay(/\bfactura\b/)) {
    if (hay(SIN_TITULO) || respuestas.documento === 'no') return fin(r('deuda_declarativa', { senales: ['Te deben plata', 'No hay documento firmado'] }));
    if (hay(TITULO) || respuestas.documento === 'si') return fin(r('deuda_ejecutiva', { senales: ['Te deben plata', 'Hay un documento firmado'] }));
    if (pedir('documento')) return pregunta('documento');
    return fin(r('remitir_persona', { certeza: 'baja', senales: ['No es claro si hay un documento que sirva para cobrar'] }));
  }

  // 9. Vecinos.
  if (molestia && (vecinos || hay(/\b(bar|taller|discoteca|local|al lado)\b/))) {
    if (!ahora && pedir('ahora') && !hay(/\b(todos los|cada|toda la noche|todo el dia|siempre)\b/)) return pregunta('ahora');
    if (respuestas.ahora === 'si') return fin(r('convivencia_policia_en_sitio', { senales: ['Está pasando ahora'] }));
    return fin(r('convivencia_inspector', { remite: agresion, senales: ['Un problema con vecinos o un local cercano', 'Ruido u otra molestia'], notas: agresion ? ['Contaste que hubo empujones. Si vuelve a pasar, llama al 123.'] : [] }));
  }

  // 10. No se reconoció: se le pregunta a la persona antes de remitir.
  if (pedir('tema')) return pregunta('tema');
  const elegido = { familia: 'violencia_intrafamiliar', hijos: 'alimentos_ordinario', arriendo: 'arriendo_restitucion', vecinos: 'convivencia_inspector', celular: 'hurto_celular' }[respuestas.tema];
  if (respuestas.tema === 'deuda') {
    if (pedir('documento')) return pregunta('documento');
    if (respuestas.documento !== 'nose') return fin(r(respuestas.documento === 'si' ? 'deuda_ejecutiva' : 'deuda_declarativa', { certeza: 'media', senales: ['Elegiste: me deben plata'] }));
  } else if (elegido) {
    if (respuestas.tema === 'hijos' && pedir('seguridad')) return pregunta('seguridad');
    if (respuestas.seguridad === 'si') return fin(r('violencia_intrafamiliar', { certeza: 'media', senales: ['Nos dijiste que hay golpes, amenazas o miedo'] }));
    return fin(r(elegido, { certeza: 'media', senales: ['Elegiste el tema que más se parece'] }));
  }

  return fin(r('remitir_persona', { certeza: 'baja', senales: [t.trim().split(' ').length < 6 ? 'Contaste muy poco para orientarte bien' : 'No reconocimos el tema con certeza'] }));
}

/**
 * Otros problemas que el mismo mensaje menciona, aparte de la ruta principal.
 * Un relato puede tener varios temas: aquí no se decide la ruta, solo se avisa de lo que se nombra.
 * shortcut: palabras clave, no un clasificador; si aparece un tema que no reconoce, se queda sin aviso. Ampliar con más relatos reales.
 */
export function otrosTemas(relato, principal) {
  const t = normalizar(relato);
  const hay = (re) => re.test(t);
  const otros = [];
  const add = (ruta, senal) => { if (ruta !== principal && !otros.some((o) => o.ruta === ruta)) otros.push(r(ruta, { senales: [senal] })); };

  if ((hay(HIJOS) || hay(/\balimentos\b/)) && hay(NO_APORTA) && !hay(ARRIENDO)) add('alimentos_ordinario', 'Hablas de la cuota de alimentos');
  if (hay(ARRIENDO) || hay(ECHAR)) add('arriendo_restitucion', 'Hablas de un problema de arriendo');
  if (hay(MOLESTIA) && hay(VECINOS)) add('convivencia_inspector', 'Hablas de ruido o molestias de vecinos');
  if (hay(CEL) && hay(ROBO)) add('hurto_celular', 'Hablas de un celular que te quitaron');
  if (hay(DEUDA) && !hay(BANCO)) add(hay(SIN_TITULO) ? 'deuda_declarativa' : 'deuda_ejecutiva', 'Hablas de una deuda que te deben');

  // Temas que la tabla no cubre: se nombran y se remiten a una persona, sin adivinar la autoridad.
  for (const [tema, re] of FUERA) {
    if (tema === 'cobro con amenazas' || !hay(re)) continue;
    if (!otros.some((o) => o.tema === tema)) otros.push(r('remitir_persona', { certeza: 'baja', tema, senales: [`Mencionas: ${tema}. Esto necesita una persona.`] }));
  }
  return otros;
}
