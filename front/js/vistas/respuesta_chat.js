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
// Los números de las líneas de ayuda se vuelven enlaces para marcar con un toque.
const conTel = (t) => e(t).replace(/\b(123|155|141|106|122)\b/g, '<a href="tel:$1">$1</a>');
const lista = (xs, cls = '') => (xs?.length ? `<ul class="${cls}">${xs.map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : '');

function mapa(s) {
  const lat = Number(s.lat), lon = Number(s.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '';
  const d = 0.006;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - d},${lat - d},${lon + d},${lat + d}&layer=mapnik&marker=${lat},${lon}`;
  return `<iframe class="mapa" title="Mapa de ${e(s.nombre)}" src="${e(src)}" loading="lazy"></iframe>
    <p><a href="https://www.openstreetmap.org/directions?to=${lat},${lon}" target="_blank" rel="noreferrer">Cómo llegar${icono('externo')}<span class="sr"> (abre otra página)</span></a></p>`;
}

function sedesHtml(sedes, conMapa = true) {
  if (!sedes?.length) return '';
  const [p, ...resto] = sedes;
  const fila = (s) => `<li><strong>${e(s.nombre)}</strong><br>${e(s.direccion || '')}${s.municipio ? `<br>${e(s.municipio)}` : ''}${s.telefono ? `<br>Teléfono: <a href="tel:${e(String(s.telefono).replace(/[^\d+]/g, ''))}">${e(s.telefono)}</a>` : ''}</li>`;
  return `<ul class="sedes">${fila(p)}</ul>${conMapa ? mapa(p) : ''}${resto.length ? `<details><summary>Otras ${resto.length} cerca</summary><ul class="sedes">${resto.map(fila).join('')}</ul></details>` : ''}
    <p class="menor">Datos abiertos del Estado. Confirma horario antes de ir.</p>`;
}

// Siempre hay más de una salida: la recomendada, las otras autoridades posibles y los otros problemas contados.
const SEDE_DE = { comisaria_familia: 'comisaria_familia', inspeccion_policia: 'inspeccion_policia', centro_conciliacion: 'centro_conciliacion',
  conciliador_equidad_juez_paz: 'casa_justicia', notaria: 'notaria', fiscalia: 'fiscalia_ura', policia: 'denuncia_policia',
  icbf_defensoria_familia: 'icbf', consultorio_juridico: 'consultorio_juridico', juez: 'consultorio_juridico' };

function opcionesHtml(o) {
  const ops = o.opciones || [];
  if (ops.length < 2) return '';
  const tarjeta = (x, i) => {
    if (x.tipo === 'principal') return `<li class="opcion opcion--principal"><strong>${e(x.autoridad)}</strong><span>Recomendada: ${e(x.titulo)}. Abajo tienes el paso a paso.</span></li>`;
    if (x.tipo === 'otro_problema') return `<li class="opcion"><button type="button" class="opcion__btn" data-tramite="${e(x.tramite)}" data-titulo="${e(x.titulo)}"><strong>${e(x.titulo)}</strong><span>${e(x.autoridad)} · también lo contaste. Ver sus pasos</span></button></li>`;
    return `<li class="opcion"><button type="button" class="opcion__btn" data-alt="${i}"><strong>${e(x.autoridad)}</strong><span>${e(x.cuando || 'Otra puerta posible')}</span></button><div class="opcion__det" id="alt-${i}" hidden></div></li>`;
  };
  return `<section><h3>Tienes ${ops.length} opciones</h3><ul class="opciones-chat">${ops.map(tarjeta).join('')}</ul></section>`;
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
      <h2 id="res-titulo" tabindex="-1">${o.tramite === 'remitir_persona' ? `Una persona te orienta gratis: ${e(o.autoridad)}` : `Toca esta puerta: ${e(o.autoridad)}`}</h2>
    </div></header>
    <div class="resultado__cuerpo">
      ${o.remite && o.tramite !== 'remitir_persona' ? '<p class="confirma"><strong>Confírmalo con una persona antes de presentar algo.</strong> Un consultorio jurídico lo revisa gratis.</p>' : ''}
      <section><h3>Ya entendimos lo que pasa</h3><p>${e(t.entendimos || o.entendimos || '')}</p>
        <p class="menor">¿Algo no es así? Escríbelo abajo y lo ajustamos.</p></section>
      ${o.pasos_simples?.length ? `<section class="paso-a-paso"><h3>Qué hacer, paso a paso</h3>
        ${'speechSynthesis' in window ? `<p><button type="button" class="btn btn--linea" data-a="oir">${icono('sonido')}<span>Escuchar los pasos</span></button></p>` : ''}
        <ol class="pasos-simples">${o.pasos_simples.map((x) => `<li>${conTel(x)}</li>`).join('')}</ol>
        ${o.sedes?.length ? mapa(o.sedes[0]) : ''}</section>` : ''}
      ${t.siguiente_paso && !o.pasos_simples?.length ? `<section class="siguiente"><h3>Tu siguiente paso</h3><p><strong>${conTel(t.siguiente_paso)}</strong></p></section>` : ''}
      ${o.otros?.length ? `<section><h3>También contaste otro problema</h3><p>Ese va por otra puerta:</p><ul>${o.otros.map((x) => `<li><strong>${e(x.titulo)}</strong>: ${e(x.autoridad)}</li>`).join('')}</ul><p class="menor">Cuéntalo aparte con «Contar otro problema» para ver sus pasos.</p></section>` : ''}
      ${o.menores && !String(t.siguiente_paso || '').includes(String(o.menores).slice(0, 40)) ? `<section><h3>Como eres menor de edad</h3><p>${conTel(o.menores)}</p></section>` : ''}
      <section><h3>Por qué esta puerta</h3>${t.por_que ? `<p>${e(t.por_que)}</p>` : ''}${o.por_que && !t.por_que ? `<p>${e(o.por_que)}</p>` : ''}
        ${o.conciliacion_previa ? `<p><strong>Antes de ir al juez tienes que intentar un acuerdo:</strong> ${e(o.conciliacion_previa.replace(/^s[ií][:.,]?\s*/i, ''))}</p>` : ''}
        ${o.normas?.length ? `<details><summary>Normas en que se basa (${o.normas.length})</summary><ul class="normas">${o.normas.map((n) => `<li>${enlace(n.url, `${n.norma}${n.articulo ? `, ${n.articulo}` : ''}`)}</li>`).join('')}</ul></details>` : ''}</section>
      ${opcionesHtml(o)}
      ${(t.llevar || []).length && !o.pasos_simples?.length ? `<section><h3>Qué llevar</h3><ul class="llevar">${t.llevar.map((x) => `<li><label><input type="checkbox"> ${e(x)}</label></li>`).join('')}</ul></section>` : ''}
      ${o.tramite_probable || !o.sedes ? '' : `<section class="no-imprimir"><h3>${o.sedes.length ? 'La oficina más cercana y otras' : 'Dónde queda'}</h3><div id="sedes-chat" aria-live="polite">${sedesHtml(o.sedes, !o.pasos_simples?.length) || `<p>Dinos dónde estás para mostrarte la sede más cercana.</p>
        <p><button type="button" class="btn btn--azul" data-a="ubicar">Usar mi ubicación</button></p>${formMunicipio()}`}</div></section>`}
      <details><summary>Todo el trámite paso a paso</summary>
        ${o.pasos?.length ? `<ol class="pasos">${o.pasos.map((x) => `<li>${e(x)}</li>`).join('')}</ol>` : ''}
        ${o.llevar_todo?.length ? `<h4>Lista completa de documentos</h4>${lista(o.llevar_todo)}` : ''}
        ${o.costo ? `<p><strong>Costo:</strong> ${e(o.costo)}</p>` : ''}
        ${o.necesita_abogado ? `<p><strong>¿Necesitas abogado?</strong> ${e(o.necesita_abogado)}</p>` : ''}
        ${o.en_linea?.url ? `<p>${enlace(o.en_linea.url, o.en_linea.nombre || 'Hacerlo en línea')}</p>` : ''}
        ${o.alternativas?.length ? `<h4>Otras puertas posibles</h4><ul>${o.alternativas.map((a) => `<li><strong>${e(a.autoridad)}</strong>${a.cuando ? `: ${e(a.cuando)}` : ''}</li>`).join('')}</ul>` : ''}
        ${o.fuentes?.length ? `<h4>Fuentes</h4><ul class="normas">${[...new Set(o.fuentes.filter(url))].map((f, i) => `<li>${enlace(f, `${new URL(f).hostname.replace(/^www\./, '')} (${i + 1})`)}</li>`).join('')}</ul>` : ''}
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
    if (a === 'oir') {
      const voz = speechSynthesis, et = ev.target.closest('[data-a]').querySelector('span');
      if (voz.speaking) { voz.cancel(); et.textContent = 'Escuchar los pasos'; return; }
      const u = new SpeechSynthesisUtterance([t.entendimos || o.entendimos || '', 'Qué hacer.', ...o.pasos_simples.map((x, i) => `Paso ${i + 1}. ${x}`)].join(' '));
      u.lang = 'es-CO'; u.rate = 0.9; u.onend = () => { et.textContent = 'Escuchar los pasos'; };
      voz.speak(u); et.textContent = 'Detener';
    }
    if (a === 'ubicar') ubicar(o.tipo_sede || 'consultorio_juridico', $('#sedes-chat', nodo));
    const alt = ev.target.closest('[data-alt]');
    if (alt) {
      const x = o.opciones[Number(alt.dataset.alt)], det = $(`#alt-${alt.dataset.alt}`, nodo);
      det.hidden = !det.hidden;
      alt.setAttribute('aria-expanded', String(!det.hidden));
      if (!det.hidden && !det.innerHTML) {
        det.innerHTML = `<p>${e(x.cuando || '')}</p><div class="sedes-alt" aria-live="polite">${o.municipio ? '<p>Buscando sedes…</p>' : formMunicipio()}</div>`;
        const caja = $('.sedes-alt', det), tipo = SEDE_DE[x.puerta] || 'consultorio_juridico';
        if (o.municipio) porMunicipio(tipo, caja, o.municipio);
        det.addEventListener('submit', (ev2) => { if (!ev2.target.matches('.sede-muni')) return; ev2.preventDefault(); porMunicipio(tipo, caja, $('input', ev2.target).value.trim()); });
      }
    }
  });
  nodo.addEventListener('submit', (ev) => {
    if (!ev.target.matches('.sede-muni') || ev.target.closest('.opcion__det')) return;
    ev.preventDefault();
    porMunicipio(o.tipo_sede || 'consultorio_juridico', $('#sedes-chat', nodo), $('input', ev.target).value.trim());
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
  }, () => { caja.innerHTML = `<p>No pudimos usar tu ubicación. Escribe tu municipio:</p>${formMunicipio()}`; }, { timeout: 10000 });
}

let nForm = 0;
const formMunicipio = () => { const id = `muni-${++nForm}`; return `<form class="sede-muni sede-form" novalidate><label for="${id}">Tu municipio</label>
  <input id="${id}" autocomplete="address-level2"><button class="btn btn--linea">Buscar sedes</button></form>`; };

async function porMunicipio(tipo, caja, municipio) {
  if (municipio.length < 3) { caja.insertAdjacentHTML('beforeend', '<p class="cuadro__error">Escribe el nombre de tu municipio.</p>'); return; }
  caja.innerHTML = '<p>Buscando…</p>';
  try {
    const sedes = await sedesCercanas(tipo, { municipio });
    caja.innerHTML = sedesHtml(sedes) || `<p>No encontramos sedes en ${e(municipio)} en los datos públicos. Pregunta en la alcaldía.</p>${formMunicipio()}`;
  } catch { caja.innerHTML = `<p>No pudimos buscar sedes ahora. Intenta más tarde.</p>${formMunicipio()}`; }
}
