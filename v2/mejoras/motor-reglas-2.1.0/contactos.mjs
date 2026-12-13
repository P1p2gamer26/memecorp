// Consulta EN VIVO de los canales de contacto de una respuesta del motor.
//
// El motor (decidir) dice a qué entidades acudir y por qué ley. Este módulo busca, en el momento de responder:
//   · teléfono, correo, dirección y web de cada entidad en el directorio SIGEP II (vía Croma);
//   · si el canal en línea (p. ej. Denuncia Fácil, línea 122, demandas de la SIC) sigue publicado HOY en la página
//     oficial .gov.co de la entidad;
//   · el despacho judicial del municipio (Rama Judicial vía Croma) y la Personería (SIGEP), como ya hacía croma.mjs.
// No cambia la puerta ni la ruta: solo agrega cómo contactar. Si una consulta falla, lo dice y no inventa datos.
//
// SIGEP permite 100 consultas al día y Croma actualiza su copia una vez al día: cada resultado se guarda en
// datos/cache-en-vivo.json y se reutiliza el mismo día.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { croma, buscarDespacho, buscarPersoneria } from './croma.mjs';
import { DOMINIOS_OFICIALES } from './extractos.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CACHE = join(AQUI, 'datos', 'cache-en-vivo.json');
const hoy = () => new Date().toISOString().slice(0, 10);
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

let cache;
async function delDia(clave, fn) {
  cache ??= existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
  const c = cache[clave];
  if (c && c.dia === hoy()) return { ...c.data, desde_cache: true };
  const data = await fn();
  if (data?.ok === false) return data; // un error no se guarda: se reintenta en la próxima consulta
  cache[clave] = { dia: hoy(), data };
  writeFileSync(CACHE, JSON.stringify(cache, null, 2));
  return data;
}

// Entidad en SIGEP II (1 crédito, máximo 100 al día).
async function buscarEntidad(c, municipio) {
  const body = { query: c.sigep.query, ...(c.sigep.order ? { order: c.sigep.order } : {}), ...(c.alcance === 'municipal' ? { municipality: municipio } : {}), per_page: 5 };
  return delDia('sigep:' + JSON.stringify(body), async () => {
    const r = await croma('/co/sigep/entities-search/v1', body);
    const lista = (r.results ?? []).filter((e) => e.status === 'ACTIVA' && (!c.sigep.naturaleza || norm(e.legal_nature).includes(norm(c.sigep.naturaleza))));
    const e = lista[0];
    if (!e) return { encontrada: false, as_of: r.as_of };
    return {
      encontrada: true,
      nombre: e.name,
      telefono: [e.phone, e.mobile].filter(Boolean).join(' · ') || null,
      correo: e.email ?? null,
      direccion: e.address ?? null,
      municipio: e.municipality ?? null,
      web: e.website ?? null,
      as_of: r.as_of,
    };
  });
}

// ¿Sigue publicado hoy el canal en la página oficial? Se lee la página y se busca la evidencia del canal.
async function paginaHoy(fuente) {
  return delDia('web:' + fuente.pagina, async () => {
    const res = await fetch(fuente.pagina, { headers: { 'User-Agent': 'Mozilla/5.0 (orientacion-juridica)' }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) return { ok: false, motivo: `HTTP ${res.status}` };
    const html = await res.text();
    const texto = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
    return { ok: true, contenido: norm(texto + ' ' + html) };
  });
}

async function canalesWeb(claves, web) {
  const out = [];
  for (const k of claves) {
    const [w, c] = k.split('.');
    const f = web[w];
    const canal = f.canales[c];
    const item = { texto: canal.texto, ...(canal.url ? { url: canal.url } : {}), ...(canal.telefono ? { telefono: canal.telefono } : {}), pagina_oficial: f.pagina };
    if (!DOMINIOS_OFICIALES.test(new URL(f.pagina).hostname)) continue; // solo .gov.co
    let p;
    try { p = await paginaHoy(f); } catch (e) { p = { ok: false, motivo: e.name === 'TimeoutError' ? 'la página no respondió' : e.message }; }
    const evidencia = canal.url && canal.url !== f.pagina ? canal.url.replace(/^https?:\/\//, '') : canal.evidencia;
    if (p.ok && evidencia && p.contenido.includes(norm(evidencia))) out.push({ ...item, verificado: hoy(), en_vivo: true });
    else if (p.ok) out.push({ ...item, verificado: null, en_vivo: true, nota: `Hoy la página oficial ya no muestra este canal: no lo uses sin confirmarlo.` });
    else out.push({ ...item, verificado: f.consultado, en_vivo: false, nota: `Hoy no se pudo abrir la página oficial (${p.motivo}); el canal se verificó el ${f.consultado}.` });
  }
  return out;
}

// base = cargarBase() del motor (se pasa para no importar motor.mjs y evitar un ciclo).
export async function consultarContactos(d, hechos, base) {
  const salida = { consultado: new Date().toISOString(), entidades: [] };
  if (!d || d.estado === 'preguntar') return salida; // sin puerta no hay a quién llamar todavía
  const municipio = hechos.municipio ?? null;
  for (const item of d.contactos ?? []) {
    const c = base.config.contactos[item.clave];
    const e = { entidad: item.entidad, ...(item.nota ? { nota: item.nota } : {}), fundamento: item.fundamento };
    if (c.alcance === 'municipal' && !municipio) e.falta_municipio = 'Dime en qué municipio estás para buscar el contacto.';
    else {
      try {
        const s = await buscarEntidad(c, municipio);
        e.directorio = s.encontrada ? { ...s, fuente: 'SIGEP II (Función Pública) vía Croma' } : { encontrada: false, fuente: 'SIGEP II (Función Pública) vía Croma', nota: 'No se encontró la entidad en el directorio.' };
      } catch (err) {
        e.directorio = { encontrada: false, fuente: 'SIGEP II (Función Pública) vía Croma', nota: `No se pudo consultar hoy: ${err.message}` };
      }
    }
    if (c.web?.length) e.en_linea = await canalesWeb(c.web, base.web);
    salida.entidades.push(e);
  }
  // Despacho judicial del municipio, cuando la puerta es un juez.
  if (d.autoridad?.directorio?.fuente === 'croma' && municipio) {
    try { salida.despachos = await delDia('rama:' + JSON.stringify([d.autoridad.directorio.filtro, municipio]), () => buscarDespacho(d.autoridad.directorio, municipio)); }
    catch (err) { salida.despachos = { nota: `No se pudo consultar hoy: ${err.message}` }; }
  }
  // Personería del municipio, cuando se remite a una persona.
  if (d.remision_directorio && !d.remision_directorio.falta_municipio) {
    try { const p = await delDia('personeria:' + d.remision_directorio.consulta, async () => ({ lista: await buscarPersoneria(d.remision_directorio) })); salida.personeria = p.lista; }
    catch (err) { salida.personeria = { nota: `No se pudo consultar hoy: ${err.message}` }; }
  }
  return salida;
}
