import { normalize } from './sanitize.mjs';

// Extractor de respaldo sin LLM: palabras clave → hechos con confianza moderada. Nunca decide la autoridad.
// Las señales vienen de la V1 (front/js/motor/clasificador.js), con tolerancia a errores de ortografía comunes.
const PAREJA = /\b(espos[oa]|marido|mi mujer|mi senora|pareja|companer[oa]|ex ?marido|ex ?espos[oa]|ex ?pareja|novi[oa]|mozo)\b/;
const FAMILIA = /\b(papa|mama|padre|madre|herman[oa]s?|suegr[oa]|cunad[oa]|hij[oa]s?|hijastr[oa]|taita|cuch[oa]|padrastro|madrastra|abuel[oa]|ti[oa]|prim[oa]|sobrin[oa]|yerno|nuera|familiar)\b/;
const AGRESION = /\b(peg[ao]|pego|pegue|pegan|pegando|pegaba|golpe\w*|cacheta\w*|patad\w*|punet\w*|empuj\w*|ahorc\w*|maltrat\w*|violent\w*|agred\w*|agresi\w*|morad[ao]s?|me tumbo|me forz\w*)\b/;
const AMENAZA = /\b(a la fuerza|a las malas|amenaz\w*|me (va|van) a matar|me mata|matarme|miedo|encerrad[oa]|me encierra|cuchillo|pistola|machete|navaja|revolver)\b/;
const CONTROL = /\b(me insult\w*|humill\w*|me grita|revisa mi celular|no me deja (salir|trabajar|ver a mi familia)|me quit[ao] la plata|me controla)\b/;
const ARRIENDO = /\b(arr?i?end\w*|arrend\w*|inquilin[oa]s?|alquil\w*|caser[oa]|canon|renta|no desocupa\w*|apartamento que (le )?alquilo)\b/;
const ECHAR = /\b(sacar\w*|echar\w*|desaloj\w*|me vaya|irme|cambi[oó] la chapa|cambio la guarda|no me deja entrar|me saco|nos saco)\b/;
const CHAPA = /\b(cambi\w* (la )?(chapa|cerradura|guarda)|no me deja(n)? entrar|me saco (mis cosas|las cosas)|me corto (el agua|la luz))\b/;
const VECINOS = /\b(ve[cs]in[oa]s?|(el|la|los|las) de (al lado|arriba|abajo|enfrente)|piso de arriba|la cuadra)\b/;
const MOLESTIA = /\b(ruido\w*|musica|volumen|bulla|fiestas?|perros?|ladra\w*|parlantes?|basura|humo|olor\w*|no (me )?dejan? dormir|escandalo)\b/;
const DANO = /\b(dano|danaron|dano mi|humedad|goter\w*|se me inundo|filtracion|me rompio|rompieron|tumbo (la|el) (pared|muro))\b/;
const PH = /\b(administrador\w*|administracion|copropietari\w*|propiedad horizontal|reglamento|consejo de administracion)\b/;
const DEUDA = /\b(deuda|pagare|letra de cambio|me demandaron por|me deben?|debe plata|le prest\w*|me prest\w*|prest[eo]|prestamo|plata|cobrar\w*|no me (ha )?pag\w*|no me quiere pagar|quedo mal|lucas|palos|millones)\b/;
const TITULO = /\b(pagare|letra de cambio|letra|cheque|documento firmado|me firmo|firmamos)\b/;
const SIN_TITULO = /\b(nada firmado|no firm\w*|de palabra|no hay (nada|papeles)|sin (papeles|documento)|por nequi|por daviplata|transferencia|solo mensajes)\b/;
const ALIMENTOS = /\b(para la comida|no (le|les) dan nada|no recibe nada|cuota|alimentos|alimentaria|no (me )?(ha )?(pasa\w*|manda\w*|da\w*|aporta\w*|responde\w*)|no responde por|manutencion|pension alimenticia|utiles)\b/;
const HIJOS = /\b(hij[oa]s?|pela[od]?[oa]?s?|chin[oa]s|nin[oa]s?|bebe|menor(es)?|mis muchachos)\b/;
const ADULTO = /\b(mi (mama|papa) (ya )?(mayor|anciana|anciano)|(de|tiene|tengo) [2-9]\d anos|adulto mayor|no puede trabajar)\b/;
const DEMANDADO = /\b(me (llego|notificaron) (una )?demanda|me demandaron|me notificaron|juzgado me)\b/;
const CONCILIO = /\b(ya (fui|fuimos) a conciliar|audiencia de conciliacion|acta de conciliacion|ya conciliamos|no hubo acuerdo|no llego a la conciliacion)\b/;
const CONTRATO = /\b(contrato (firmado|escrito|de arriendo)|tengo (el )?contrato|firmo (el )?contrato)\b/;
const SIN_CONTRATO = /\b(sin contrato|no hay contrato|no firmamos|de palabra|contrato no (esta|es) (por )?escrito|no tenemos contrato)\b/;
const SALUD = /\b(eps|ips|cita medica|medicamento\w*|cirugia|tratamiento|hospital|clinica|me negaron (la|el) (cita|examen|cirugia|medicamento))\b/;
const LABORAL = /\b(jefe|patron|empleador\w*|me (despidieron|echaron del trabajo|botaron)|despido|liquidacion|salario|sueldo|prestaciones|trabajo|contrato laboral)\b/;
const EMBARAZO = /\b(embarazad\w*|licencia de maternidad|en embarazo)\b/;
const CONSUMO = /\b(compre|compra|garantia|producto|tienda|almacen|me vendi\w*|salio mal[oa]|salio danad\w*|defectuos\w*|no me lo entregaron)\b/;
const PARTICULAR = /\b(un particular|un senor|una senora|por marketplace|de segunda|usad[oa])\b/;
const DIVORCIO = /\b(divorci\w*|separarnos|separarme)\b/;
const CUSTODIA = /\b(custodia|visitas|ver a (mi|mis) hij\w*|no me deja ver a)\b/;
const PATERNIDAD = /\b(no (lo|la) quiere reconocer|reconozca (a )?(mi|el|la) (hij\w*|bebe|nin\w*)|prueba de adn|paternidad)\b/;
const HERENCIA = /\b(herencia|sucesion|murio mi (papa|mama|padre|madre|espos\w*)|bienes que dejo)\b/;
const UNION = /\b(union (marital|libre)|vivimos juntos \d+|sociedad patrimonial)\b/;
const PENAL = /\b(me robaron|robo|hurto|estafa\w*|me estafaron|denunciar|denuncia)\b/;
const NOMBRE = /\b(cambiar(me)? (el|mi) nombre|cambio de nombre)\b/;
const MAYOR = /\b(abuel[oa]|adulto mayor|persona mayor|anciano|anciana)\b/;
const ABANDONO = /\b(abandon\w*|solo y sin|nadie (lo|la) cuida|lo dejaron solo|la dejaron sola)\b/;
const BANCO = /\b(banco|tarjeta de credito|credito de libranza|entidad financiera|bancolombia|davivienda)\b/;
const ESTADO = /\b(alcaldia|gobernacion|ministerio|entidad publica|secretaria de)\b/;

const MUNIS = ['bogota', 'medellin', 'cali', 'barranquilla', 'cartagena', 'bucaramanga', 'cucuta', 'pereira', 'manizales', 'ibague', 'santa marta', 'villavicencio', 'pasto', 'monteria', 'neiva', 'soacha', 'bello', 'soledad', 'armenia', 'popayan', 'tunja', 'valledupar', 'sincelejo', 'quibdo', 'riohacha'];

function amount(t) {
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(millones|millon|palos|melones|mill)\b/) ?? t.match(/(\d+(?:[.,]\d+)?)\s*(mil|lucas|barras)\b/) ?? t.match(/\$\s*([\d.]{4,})/);
  if (!m) return null;
  const n = Number(m[1].replace(/\.(?=\d{3})/g, '').replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  if (/millon|palo|melon|mill$/.test(m[2] ?? '')) return Math.round(n * 1e6);
  if (/mil|luca|barra/.test(m[2] ?? '')) return Math.round(n * 1e3);
  return n;
}

export function extractFallback(relato) {
  const t = normalize(relato);
  const has = (re) => re.test(t);
  const f = {};
  const set = (k, value, confidence = 0.75) => { f[k] = { value, confidence }; };

  const violence = has(AGRESION) || has(AMENAZA) || has(CONTROL);
  if (violence) {
    set('violenceRisk', true, has(AGRESION) || has(AMENAZA) ? 0.8 : 0.5);
    if (has(PAREJA) || (has(FAMILIA) && !has(VECINOS))) set('aggressorIsFamily', true, 0.7);
    else if (has(VECINOS) || has(/\b(desconocid[oa]|un man|un tipo|el dueno|el arrendador|el propietario)\b/)) set('aggressorIsFamily', false, 0.7);
  }
  const arriendo = has(ARRIENDO) || (has(/\b(dueno|propietari[oa])\b/) && has(ECHAR));
  if (arriendo) {
    set('conflictType', 'arriendo', 0.8);
    const soyInquilino = has(/\b(soy (el |la )?inquilin\w*|el dueno|la duena|el propietario|la propietaria|el arrendador|la arrendadora|me (quiere|quieren) (sacar|echar|desalojar)\w*|pago (el )?arriendo|donde vivo|debo el arriendo)\b/);
    const soyDueno = has(/\b(mi inq?u?ilin\w*|el inq?u?ilin\w*|la inq?u?ilin\w*|arrendatari\w*|le arriendo|le alquilo|tengo (un|una) (apartamento|casa|local) arrendad\w*|no me paga(n)? el arr?iendo)\b/);
    const yoInquilino = has(/\bsoy (el |la )?inquilin/);
    if (soyDueno && (!soyInquilino || has(/\b(mi inq?u?ilin|le arriendo|le alquilo)/)) && !yoInquilino) { set('role', 'demandante'); if (has(/\b(no (me )?(ha )?paga\w*|debe|mora|atrasad\w*|sin pagar)\b/)) set('subtype', 'no_pago_canon'); if (has(/\b(que se vaya|desocupe|me devuelva|sacarlo|sacarla|recuperar)\b/)) set('claim', has(/\b(pague|pagar|cobrar|plata)\b/) ? 'ambas' : 'restituir', 0.65); else if (has(/\b(que me pague|cobrar)\b/)) set('claim', 'cobrar', 0.65); }
    if (yoInquilino || (soyInquilino && !soyDueno)) { set('role', 'demandado'); if (has(CHAPA)) { set('lockedOut', true); set('subtype', 'desalojo_sin_orden', 0.7); } else if (has(ECHAR)) set('subtype', 'desalojo_sin_orden', 0.55); }
    if (has(SIN_CONTRATO)) set('writtenLease', false, 0.7); else if (has(CONTRATO)) set('writtenLease', true, 0.7);
  } else if (has(ALIMENTOS) && (has(HIJOS) || has(/\b(papa|mama|padre|madre)\b/))) {
    set('conflictType', 'alimentos', 0.8);
    if (has(HIJOS) && !has(ADULTO)) set('hasMinors', true, has(/\b(nin[oa]|bebe|menor|chin[oa]|pelad)\b/) ? 0.8 : 0.6); else if (has(ADULTO)) set('hasMinors', false, 0.7);
  } else if (has(SALUD)) {
    set('conflictType', 'salud', 0.75);
  } else if (has(LABORAL) && !has(DEUDA)) {
    set('conflictType', 'laboral', 0.75);
    if (has(EMBARAZO)) set('subtype', 'despido_embarazo', 0.75);
  } else if (has(DIVORCIO) || has(CUSTODIA) || has(PATERNIDAD) || has(HERENCIA) || has(UNION)) {
    set('conflictType', 'familia', 0.75);
    if (has(DIVORCIO)) { set('subtype', 'divorcio', 0.75); if (has(/\b(los dos queremos|de (comun|mutuo) acuerdo|estamos de acuerdo)\b/)) set('mutualAgreement', true, 0.7); else if (has(/\b(no quiere|no acepta|no me da el divorcio)\b/)) set('mutualAgreement', false, 0.7); }
    else if (has(CUSTODIA)) set('subtype', 'custodia_visitas', 0.75);
    else if (has(PATERNIDAD)) set('subtype', 'paternidad', 0.75);
    else if (has(HERENCIA)) set('subtype', 'sucesion', 0.75);
    else set('subtype', 'union_marital', 0.65);
  } else if (has(MAYOR) && has(ABANDONO)) {
    set('conflictType', 'adulto_mayor', 0.75);
    set('subtype', 'abandono', 0.75);
  } else if (has(NOMBRE)) {
    set('conflictType', 'registro_civil', 0.75);
    set('subtype', 'cambio_nombre', 0.8);
  } else if (has(CONSUMO) && !has(DEUDA)) {
    set('conflictType', 'consumo', 0.7);
    set('sellerIsBusiness', !has(PARTICULAR), 0.65);
    if (has(/\b(salio mal[oa]|salio danad\w*|defectuos\w*|no funciona|se dano)\b/)) set('subtype', 'producto_defectuoso', 0.7);
  } else if (has(PENAL) && !violence) {
    set('conflictType', 'penal', 0.7);
  } else if (has(VECINOS) && (has(MOLESTIA) || has(DANO))) {
    set('conflictType', 'convivencia', 0.8);
    if (has(PH)) set('isCondominium', true, 0.7);
    if (has(DANO)) set('subtype', 'danos_materiales', 0.7);
    else set('subtype', 'ruido', 0.7);
  } else if (has(DEUDA) || has(BANCO)) {
    set('conflictType', 'deuda', 0.75);
    set('role', has(/\b(me cobran|me estan cobrando|yo le debo|debo plata|me demandaron|me notificaron)\b/) ? 'demandado' : 'demandante', 0.65);
    if (has(BANCO)) set('subtype', 'financiero', 0.7);
    if (has(TITULO)) set('hasTitleDocument', true, 0.75); else if (has(SIN_TITULO)) set('hasTitleDocument', false, 0.75);
  } else if (violence) set('conflictType', 'violencia', 0.7);

  if (has(ESTADO)) set('againstPublicEntity', true, 0.7);
  if (has(DEMANDADO)) set('alreadySued', true, 0.7);
  if (has(CONCILIO)) set('attemptedConciliation', true, 0.7);
  else if (has(/\b(no he ido a (ningun lado|ninguna parte|conciliar)|no hemos conciliado)\b/)) set('attemptedConciliation', false, 0.7);
  const cop = amount(t);
  if (cop) set(f.conflictType?.value === 'arriendo' && f.role?.value === 'demandante' && f.claim?.value !== 'cobrar' ? 'monthlyRentCop' : 'amountCop', cop, 0.7);
  const muni = MUNIS.find((m) => t.includes(m));
  if (muni) set('municipio', muni, 0.9);
  return { facts: f, model: 'fallback-palabras-clave', promptVersion: 'fallback-1' };
}
