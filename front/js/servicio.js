// Capa de integración. Las vistas solo hablan con este archivo, nunca con el back ni con una plataforma.
import { orientar as reglas, anonimizar, otrosTemas } from './motor/clasificador.js';
import { RUTAS, LINEAS } from './motor/rutas.js';

const cfg = () => window.CONFIG || { api: '' };
export const hayBack = () => Boolean(cfg().api);

async function pedir(ruta, opciones = {}) {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), cfg().tiempoMaximoMs || 20000);
  try {
    const res = await fetch((opciones.base ?? cfg().api) + ruta, { ...opciones, signal: corte.signal, headers: { 'content-type': 'application/json', ...opciones.headers } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(reloj); }
}

/** Chat con el modelo local (puerta/chat.py). Sale anonimizado; si falla, null y se usan las reglas. */
async function conversar(relato, respuestas, ubicacion, sugerida) {
  const base = cfg().chat;
  if (!base) return null;
  try {
    const o = await pedir('/v1/chat', { method: 'POST', base, body: JSON.stringify({ mensajes: [{ rol: 'persona', texto: anonimizar(relato) }], respuestas, ubicacion, sugerida }) });
    if (o.tipo === 'pregunta' && o.pregunta?.texto && o.pregunta.opciones?.length) return { tipo: 'pregunta', ...o.pregunta, entendimos: o.entendimos, emergencia: o.emergencia, lineas: o.lineas, origen: 'chat' };
    if (o.tipo === 'respuesta' && o.autoridad) return { ...o, origen: 'chat' };
  } catch (e) { console.warn('El chat no respondió; se usa el motor local.', e.message); }
  return null;
}

/** Pregunta de seguimiento o elección de una opción sobre un caso ya orientado. */
export async function seguirCaso(relato, tramite, texto, opcion, ubicacion = {}) {
  return pedir('/v1/chat', { method: 'POST', base: cfg().chat, body: JSON.stringify({
    mensajes: [{ rol: 'persona', texto: anonimizar(relato) }], ubicacion,
    seguimiento: { tramite, texto: anonimizar(texto || ''), ...(Number.isInteger(opcion) ? { opcion } : {}) } }) });
}

/** Sedes cercanas del catálogo del back, por coordenadas o municipio. Nunca se envía el relato. */
export async function sedesCercanas(tipo, ubicacion) {
  const q = new URLSearchParams({ tipo, ...Object.fromEntries(Object.entries(ubicacion).filter(([, v]) => v != null && v !== '')) });
  return (await pedir(`/v1/sedes?${q}`, { base: cfg().chat })).sedes || [];
}

/** Orienta un relato. El peligro se revisa aquí, antes de salir a la red. */
export async function orientar(relato, respuestas, ubicacion = {}) {
  const local = reglas(relato, respuestas);
  // Los otros temas se muestran aparte; la ruta principal sigue siendo la del motor.
  const otros = local.tipo === 'respuesta' ? otrosTemas(relato, local.ruta) : [];
  // Si el navegador ve peligro, responde aquí con las líneas y el relato no sale a la red.
  if (local.emergencia) return { ...local, origen: 'reglas', otros };
  // Sin peligro local, el chat orienta; él mismo revisa el riesgo otra vez con reglas más amplias.
  // Las reglas pasan su ruta como sugerencia: si están seguras, el chat la usa y solo explica y ubica.
  const sugerida = local.tipo === 'respuesta' ? { ruta: local.ruta, certeza: local.certeza } : null;
  const charla = await conversar(relato, respuestas, ubicacion, sugerida);
  if (charla) return charla;
  if (!hayBack()) return { ...local, origen: 'reglas', otros };
  try {
    const o = await pedir('/v1/orientar', { method: 'POST', body: JSON.stringify({ relato: anonimizar(relato), respuestas, preguntar: true }) });
    if (o.tipo === 'pregunta' && o.texto && Array.isArray(o.opciones) && o.opciones.length) return { ...o, origen: 'agente' };
    // Una ruta que no está en la tabla se descarta: el modelo no puede inventar autoridades.
    if (!Object.hasOwn(RUTAS, o.ruta)) throw new Error('Ruta fuera de la tabla');
    return {
      tipo: 'respuesta', ruta: o.ruta, origen: 'agente',
      emergencia: Boolean(o.emergencia),
      remite: RUTAS[o.ruta].remite || Boolean(o.remite) || o.certeza === 'baja',
      certeza: ['alta', 'media', 'baja'].includes(o.certeza) ? o.certeza : 'baja',
      senales: (o.senales || []).map(String).slice(0, 4), notas: [],
      lineas: (o.lineas || []).filter((l) => Object.hasOwn(LINEAS, l)),
    };
  } catch (e) {
    console.warn('El back no respondió; se usa el motor local.', e.message);
    return { ...local, origen: 'reglas' };
  }
}

// ---- Directorios públicos: se consulta solo el municipio, nunca el relato. ----
const comodin = (t) => t.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z ]/g, '').trim().replace(/[AEIOUN]/g, '_');
const limpio = (v) => (!v || /^(null|sin registro|no registra|n\/?a)$/i.test(String(v).trim()) ? '' : String(v).trim());
const SOCRATA = {
  comisarias: { id: '7tuu-upb2', muni: 'nombre_1', m: (x) => ({ lugar: lugar(x.nombre_1, x.nombre), nombre: x.nombre_comisaria, direccion: x.direcci_n_comisara, telefono: x.telefono_de_contacto, horario: x.horario_de_atenci_n, lat: Number(x.latitud_de_ubicaci_n_de_la), lon: Number(x.longitud_de_ubicaci_n_de) }) },
  conciliacion: { id: '7p9a-zd9k', muni: 'ciudad', m: (x) => ({ lugar: lugar(x.ciudad, x.departamento), nombre: x.nombre, direccion: x.direcci_n_centro, telefono: x.tel_fono_centro }) },
  casas: { id: 'bmcc-69wd', muni: 'municipio', m: (x) => ({ lugar: lugar(x.municipio, x.departamento), nombre: x.casa_de_justicia, direccion: x.direcci_n, telefono: x.numero_fijo, horario: x.horario_de_atencion }) },
};
export const LOCALIDADES = ['Usaquén', 'Chapinero', 'Santa Fe', 'San Cristóbal', 'Usme', 'Tunjuelito', 'Bosa', 'Kennedy', 'Fontibón', 'Engativá', 'Suba', 'Barrios Unidos', 'Teusaquillo', 'Los Mártires', 'Antonio Nariño', 'Puente Aranda', 'La Candelaria', 'Rafael Uribe Uribe', 'Ciudad Bolívar', 'Sumapaz'];

export async function buscarSedes(tipo, municipio, localidad) {
  const esBogota = /bogot/i.test(municipio);
  if (tipo === 'inspecciones' && esBogota && localidad) {
    // No se pide el nombre del inspector: es un dato personal.
    const q = new URLSearchParams({ where: `LOCALIDAD=${Number(localidad)}`, outFields: 'NOM_INSPECCION,DIRECCION,HORARIO', returnGeometry: 'false', f: 'json' });
    const r = await fetch(`https://mapas.gobiernobogota.gov.co/waserver/rest/services/inspeccionpolicia/MapServer/0/query?${q}`);
    if (!r.ok) throw new Error('mapa');
    const { features = [] } = await r.json();
    return { fuente: { nombre: 'Secretaría Distrital de Gobierno de Bogotá', url: 'https://mapas.gobiernobogota.gov.co' }, sedes: unir(features.map(({ attributes: a }) => ({ nombre: a.NOM_INSPECCION, direccion: a.DIRECCION, horario: a.HORARIO }))) };
  }
  const d = SOCRATA[tipo === 'inspecciones' ? 'casas' : tipo];
  const patron = comodin(municipio);
  if (patron.replace(/[_ ]/g, '').length < 2) return { sedes: [], fuente: null };
  const q = new URLSearchParams({ $where: `upper(${d.muni}) like '%${patron}%'`, $limit: '300' });
  const r = await fetch(`https://www.datos.gov.co/resource/${d.id}.json?${q}`);
  if (!r.ok) throw new Error('datos.gov.co');
  return { fuente: { nombre: 'datos.gov.co', url: `https://www.datos.gov.co/d/${d.id}` }, sustituto: tipo === 'inspecciones', sedes: unir(delMunicipio(await r.json(), d.muni, municipio).map(d.m)) };
}
// El comodín de la consulta tolera tildes, pero también trae parecidos (Soacha y Siachoque, Cali y Calamar).
// Aquí se exige el nombre por palabras completas: es mejor no mostrar nada que mandar a otro municipio.
const plano = (t) => ` ${String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z]+/g, ' ').trim()} `;
const delMunicipio = (filas, campo, buscado) => filas.filter((f) => plano(f[campo]).includes(plano(buscado)))
  .sort((a, b) => (plano(b[campo]) === plano(buscado)) - (plano(a[campo]) === plano(buscado)));
const lugar = (m, d) => (plano(m) === plano(d) ? m : `${m}, ${String(d).replace(/_/g, ' ')}`);
function unir(lista) {
  const vistos = new Set();
  return lista.map((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, limpio(v)])))
    .filter((s) => s.direccion && !vistos.has(s.nombre + s.direccion) && vistos.add(s.nombre + s.direccion));
}

// ---- Sesión simulada: perfiles ficticios, sin contraseña ni cédula. ----
export const PERFILES = {
  ciudadana: { id: 'ciudadana', nombre: 'Persona de prueba', rol: 'Ciudadanía', tipo: 'ciudadania' },
  // Nombres inventados. Cualquier parecido con una persona real es coincidencia.
  abogado1: { id: 'abogado1', nombre: 'Andrés Felipe Cardona Ruiz', rol: 'Abogado litigante, 200 procesos. Perfil ficticio', tipo: 'abogado', correo: 'andres.cardona@ejemplo.test' },
  abogado2: { id: 'abogado2', nombre: 'Natalia Ospina Mejía', rol: 'Abogada litigante, 200 procesos. Perfil ficticio', tipo: 'abogado', correo: 'natalia.ospina@ejemplo.test' },
};
export const sesion = {
  get actual() { return PERFILES[sessionStorage.getItem('perfil')] || null; },
  entrar(id) { sessionStorage.setItem('perfil', id); },
  salir() { sessionStorage.removeItem('perfil'); },
};

// ---- Hub de procesos ----
export async function tablero(perfil) {
  if (hayBack()) { try {
    // Solo con datos sintéticos. En producción la identidad viaja en el token de Autenticación Digital.
    const t = await pedir('/v1/tablero', { headers: { 'x-perfil-prueba': perfil } });
    if (!Array.isArray(t.procesos) || !Array.isArray(t.conectores)) throw new Error('Respuesta incompleta');
    return t;
  } catch (e) { console.warn('Sin back para el tablero; datos sintéticos.', e.message); } }
  const { generar } = await import('./sinteticos/procesos.js');
  return generar(perfil);
}
const clave = (p, k) => `hub:${p}:${k}`;
export const guardado = {
  leer(p, k, def) { try { return JSON.parse(localStorage.getItem(clave(p, k))) ?? def; } catch { return def; } },
  poner(p, k, v) { localStorage.setItem(clave(p, k), JSON.stringify(v)); },
};
