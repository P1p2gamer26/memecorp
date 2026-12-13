// Respuesta del chat con modelo (puerta/chat.py): personal arriba, ficha completa plegada, sede en el mapa.
// Todo texto pasa por e(); las URL solo se aceptan si son http(s).
import { $, e, icono } from '../util.js';
import { LINEAS } from '../motor/rutas.js';
import { sedesCercanas } from '../servicio.js';

const URGENTE = {
  vida: ['No tienes que pasar por esto a solas', 'Llama ahora a la línea 106 o al 123. Te escucha una persona, es gratis y atiende todo el día.'],
  menor: ['Llama ahora para que te protejan', 'Lo que te pasa no es tu culpa. No necesitas pruebas para llamar al 141 o al 123.'],
  peligro: ['Primero, tu seguridad', 'Si estás en peligro, llama al 123 antes de hacer cualquier trámite.'],
};
const url = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : null);
const enlace = (u, texto) => (url(u) ? `<a href="${e(url(u))}" target="_blank" rel="noreferrer">${e(texto)}${icono('externo')}<span class="sr"> (abre otra página)</span></a>` : e(texto));
const linea = (n) => (LINEAS[n] ? `<a class="linea" href="tel:${n}">${icono('tel')}<strong>${n}</strong><span>${e(LINEAS[n].para)}</span></a>` : '');
const lista = (xs, cls = '') => (xs?.length ? `<ul class="${cls}">${xs.map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : '');

function mapa(s) {
  const lat = Number(s.lat), lon = Number(s.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '';
  const d = 0.006;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - d},${lat - d},${lon + d},${lat + d}&layer=mapnik&marker=${lat},${lon}`;
  return `<iframe class="mapa" title="Mapa de ${e(s.nombre)}" src="${e(src)}" loading="lazy"></iframe>
    <p><a href="https://www.openstreetmap.org/directions?to=${lat},${lon}" target="_blank" rel="noreferrer">Cómo llegar${icono('externo')}<span class="sr"> (abre otra página)</span></a></p>`;
}

function sedesHtml(sedes) {
  if (!sedes?.length) return '';
  const [p, ...resto] = sedes;
  const fila = (s) => `<li><strong>${e(s.nombre)}</strong><br>${e(s.direccion || '')}${s.municipio ? `<br>${e(s.municipio)}` : ''}${s.telefono ? `<br>Teléfono: ${e(s.telefono)}` : ''}</li>`;
  return `<ul class="sedes">${fila(p)}</ul>${mapa(p)}${resto.length ? `<details><summary>Otras ${resto.length} cerca</summary><ul class="sedes">${resto.map(fila).join('')}</ul></details>` : ''}
    <p class="menor">Datos abiertos del Estado. Confirma horario antes de ir.</p>`;
}

export function responderChat(o, hilo, segundos) {
  const t = o.texto || {};
  const nodo = document.createElement('article');
  nodo.className = 'resultado';
  nodo.setAttribute('aria-labelledby', 'res-titulo');
  nodo.innerHTML = `
    ${o.emergencia ? `<section class="urgente"><h2>${URGENTE[o.tipo_riesgo] ? URGENTE[o.tipo_riesgo][0] : 'Primero, tu seguridad'}</h2><p>${URGENTE[o.tipo_riesgo] ? URGENTE[o.tipo_riesgo][1] : 'Si estás en peligro, llama ahora. Es gratis y atiende todo el día.'}</p><div class="lineas">${(o.lineas || []).map(linea).join('')}</div></section>` : ''}
    <header class="resultado__cabeza"><div>
      ${o.titulo ? `<p class="resultado__tema">${e(o.titulo)}</p>` : ''}
      <h2 id="res-titulo" tabindex="-1">${o.tramite === 'remitir_persona' ? 'Habla con una persona antes de ir a una entidad' : `Toca esta puerta: ${e(o.autoridad)}`}</h2>
    </div></header>
    <div class="resultado__cuerpo">
      ${o.remite && o.tramite !== 'remitir_persona' ? '<p class="confirma"><strong>Confírmalo con una persona antes de presentar algo.</strong> Un consultorio jurídico lo revisa gratis.</p>' : ''}
      <section><h3>Lo que entendimos</h3><p>${e(t.entendimos || o.entendimos || '')}</p>
        <p class="menor">¿Algo no es así? Escríbelo abajo en «Contar otro problema» con el dato correcto.</p></section>
      ${t.siguiente_paso ? `<section class="siguiente"><h3>Tu siguiente paso</h3><p><strong>${e(t.siguiente_paso)}</strong></p></section>` : ''}
      ${o.menores ? `<section><h3>Como eres menor de edad</h3><p>${e(o.menores)}</p></section>` : ''}
      <section><h3>Por qué esta puerta</h3>${t.por_que ? `<p>${e(t.por_que)}</p>` : ''}${o.por_que && !t.por_que ? `<p>${e(o.por_que)}</p>` : ''}
        ${o.normas?.length ? `<ul class="normas" aria-label="Normas en que se basa">${o.normas.map((n) => `<li>${enlace(n.url, `${n.norma}${n.articulo ? `, ${n.articulo}` : ''}`)}</li>`).join('')}</ul>` : ''}
        ${o.conciliacion_previa ? `<p>${e(o.conciliacion_previa)}</p>` : ''}</section>
      ${(t.llevar || []).length ? `<section><h3>Qué llevar</h3><ul class="llevar">${t.llevar.map((x) => `<li><label><input type="checkbox"> ${e(x)}</label></li>`).join('')}</ul></section>` : ''}
      ${o.tramite_probable || !o.sedes ? '' : `<section class="no-imprimir"><h3>Dónde queda</h3><div id="sedes-chat" aria-live="polite">${sedesHtml(o.sedes) || `<p>Dinos dónde estás para mostrarte la sede más cercana.</p>
        <p><button type="button" class="btn btn--azul" data-a="ubicar">Usar mi ubicación</button></p>`}</div></section>`}
      <details><summary>Todo el trámite paso a paso</summary>
        ${o.pasos?.length ? `<ol class="pasos">${o.pasos.map((x) => `<li>${e(x)}</li>`).join('')}</ol>` : ''}
        ${o.llevar_todo?.length ? `<h4>Lista completa de documentos</h4>${lista(o.llevar_todo)}` : ''}
        ${o.costo ? `<p><strong>Costo:</strong> ${e(o.costo)}</p>` : ''}
        ${o.necesita_abogado ? `<p><strong>¿Necesitas abogado?</strong> ${e(o.necesita_abogado)}</p>` : ''}
        ${o.en_linea?.url ? `<p>${enlace(o.en_linea.url, o.en_linea.nombre || 'Hacerlo en línea')}</p>` : ''}
        ${o.alternativas?.length ? `<h4>Otras puertas posibles</h4><ul>${o.alternativas.map((a) => `<li><strong>${e(a.autoridad)}</strong>${a.cuando ? `: ${e(a.cuando)}` : ''}</li>`).join('')}</ul>` : ''}
        ${o.fuentes?.length ? `<h4>Fuentes</h4><ul class="normas">${o.fuentes.filter(url).map((f) => `<li>${enlace(f, new URL(f).hostname)}</li>`).join('')}</ul>` : ''}
      </details>
    </div>
    <footer class="resultado__pie no-imprimir">
      <div class="acciones">
        <button type="button" class="btn btn--linea" data-a="imprimir">${icono('imprimir')}Imprimir</button>
        <button type="button" class="btn btn--linea" data-a="otro">Contar otro problema</button>
      </div>
      <p class="menor">Respuesta en ${segundos} ${segundos === 1 ? 'segundo' : 'segundos'}. ${o.generado_por === 'modelo' ? 'Un modelo de inteligencia artificial que corre en nuestro equipo escribió el resumen; la autoridad, las normas y los pasos vienen de fichas con fuente oficial.' : 'La autoridad, las normas y los pasos vienen de fichas con fuente oficial.'} Es orientación, no asesoría jurídica.</p>
    </footer>`;
  hilo.append(nodo);
  if (o.tramite === 'remitir_persona' && o.pasos?.length) {
    $('.resultado__cuerpo', nodo).insertAdjacentHTML('beforeend', `<section><h3>Qué hacer</h3><ol class="pasos">${o.pasos.map((x) => `<li>${e(x)}</li>`).join('')}</ol></section>`);
  }
  nodo.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (a === 'imprimir') print();
    if (a === 'ubicar') ubicar(o.tipo_sede || 'consultorio_juridico', $('#sedes-chat', nodo));
  });
  return nodo;
}

function ubicar(tipo, caja) {
  if (!navigator.geolocation) { caja.innerHTML = '<p>Tu navegador no comparte la ubicación. Pregunta en la alcaldía de tu municipio.</p>'; return; }
  caja.innerHTML = '<p>Buscando la sede más cercana…</p>';
  // La ubicación solo se usa para esta búsqueda y no se guarda.
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    try {
      const sedes = await sedesCercanas(tipo, { lat: coords.latitude.toFixed(4), lon: coords.longitude.toFixed(4) });
      caja.innerHTML = sedesHtml(sedes) || '<p>No tenemos sedes de este tipo cerca en los datos públicos. Pregunta en la alcaldía.</p>';
    } catch { caja.innerHTML = '<p>No pudimos buscar sedes ahora. Intenta más tarde.</p>'; }
  }, () => { caja.innerHTML = '<p>No pudimos usar tu ubicación. Pregunta en la alcaldía de tu municipio.</p>'; }, { timeout: 10000 });
}
