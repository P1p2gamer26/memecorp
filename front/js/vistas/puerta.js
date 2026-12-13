import { $, $$, e, icono, anunciar } from '../util.js';
import { orientar, buscarSedes, LOCALIDADES, seguirCaso } from '../servicio.js';
import { RUTAS, PUERTAS, NORMAS, LINEAS } from '../motor/rutas.js';
import { cuadro, conectarCuadro } from './cuadro.js';
import { puerta as dibujo } from './inicio.js';
import { responderChat, responderSeguimiento, conectarPestanas } from './respuesta_chat.js';

export const titulo = '¿A qué puerta toco?';
let hilo, caso, inicio;
// Ubicación aproximada (3 decimales, ~100 m) solo para buscar la oficina más cercana; no se guarda.
let ubicacion = {};
let ubicacionLista = Promise.resolve();
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function montar(main) {
  caso = null;
  main.innerHTML = `<div class="ancho ancho--lectura charla">
    <h1 tabindex="-1">¿A qué puerta toco?</h1>
    <div id="hilo" class="hilo" role="log" aria-label="Conversación"></div>
    <div id="zona-cuadro">${cuadro({ id: 'relato' })}</div>
  </div>`;
  hilo = $('#hilo');
  conectarCuadro(main, nuevo);
  const pendiente = sessionStorage.getItem('relato-pendiente');
  sessionStorage.removeItem('relato-pendiente');
  ubicacionLista = pedirUbicacion();
  if (pendiente) nuevo(pendiente);
  else saludo();
}

// La ubicación se pide de una vez al entrar: así la primera respuesta ya trae la oficina más cercana y su mapa.
function pedirUbicacion() {
  if (!navigator.geolocation || ubicacion.lat) return Promise.resolve();
  return new Promise((listo) => {
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      ubicacion = { lat: coords.latitude.toFixed(3), lon: coords.longitude.toFixed(3) };
      listo();
    }, () => listo(), { timeout: 15000, maximumAge: 600000 });
  });
}

function saludo() {
  burbuja(`Hola. Cuéntame con tus palabras qué te pasa. Yo te digo a qué oficina ir, qué llevar y qué decir.
    <p>Para mostrarte la oficina más cercana, tu teléfono te va a preguntar si puedo ver dónde estás. Dale «Permitir».</p>`);
}

function burbuja(html, quien = 'sistema') {
  hilo.insertAdjacentHTML('beforeend', `<div class="burbuja burbuja--${quien}"><span class="sr">${quien === 'persona' ? 'Tú:' : 'Sistema:'} </span>${html}</div>`);
  return hilo.lastElementChild;
}

function nuevo(relato) {
  // Si ya hubo respuesta del chat, lo que escribe la persona se suma al mismo caso: no se empieza de cero.
  if (caso?.seguir && caso.tramite) { inicio = performance.now(); $('#zona-cuadro').hidden = true; burbuja(e(relato), 'persona'); return seguimiento(relato); }
  if (caso?.seguir) caso.relato += `\n${relato}`;
  else caso = { relato, respuestas: {} };
  inicio = performance.now();
  $('#zona-cuadro').hidden = true;
  burbuja(e(relato), 'persona');
  avanzar();
}

/** Deja la caja abajo para seguir la conversación sobre el mismo caso. */
function seguirConversando() {
  caso.seguir = true;
  burbuja('<strong>¿Quieres contarme algo más?</strong> Escríbelo aquí abajo. Por ejemplo: «ya fui y me pidieron otro papel» o «se me olvidó decir que…».');
  const z = $('#zona-cuadro');
  z.hidden = false;
  const t = $('textarea', z);
  if (t) t.placeholder = 'Agrega un dato, corrige algo o pregunta lo que quieras sobre tu caso';
}

/** Pregunta después de la respuesta («ya fui y me dijeron…») o una opción elegida: el chat sigue el mismo caso. */
async function seguimiento(texto, opcion) {
  const mio = caso;
  const b = burbuja('<span>Pensando tu respuesta…</span>');
  b.classList.add('espera');
  let o;
  try { o = await seguirCaso(mio.relato, mio.tramite, texto, opcion, ubicacion); } catch { o = null; }
  b.remove();
  if (mio !== caso) return;
  if (o?.otro_problema) { caso.relato += `\n${texto}`; caso.respuestas = {}; caso.tramite = null; caso.seguir = false; return avanzar(); }
  if (!o || o.tipo !== 'seguimiento') burbuja('No pude responder ahora. Intenta de nuevo en un momento o llama a la línea gratuita del Ministerio de Justicia.');
  else {
    const nodo = responderSeguimiento(o, hilo);
    nodo.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' });
    if (!o.otro_problema) caso.relato += texto ? `\n${texto}` : '';
  }
  seguirConversando();
}

/** Prepara todas las opciones una tras otra (el modelo atiende de a una) y las va pintando en sus pestañas. */
async function explorar(nodo, mio) {
  const listas = new Map();
  const pintar = conectarPestanas(nodo, listas);
  for (const t of [...nodo.querySelectorAll('[role="tab"]')]) {
    const i = Number(t.dataset.opcion);
    if (listas.has(i)) continue;
    let o = null;
    try { o = await seguirCaso(mio.relato, mio.tramite, '', i, ubicacion); } catch { /* la pestaña dice que no se pudo */ }
    if (mio !== caso) return;
    listas.set(i, o?.tipo === 'seguimiento' ? o : null);
    pintar();
  }
}

/** La persona eligió otra opción (otro trámite): se pide su detalle sin perder lo ya contado. */
function elegir(tramite, titulo) {
  caso.respuestas.tramite = tramite;
  inicio = performance.now();
  burbuja(e(`Quiero ver: ${titulo}`), 'persona');
  avanzar();
}

async function avanzar() {
  const mio = caso;
  // Espera visible: segundos y, si tarda, las líneas de ayuda por si es urgente.
  let reloj;
  const espera = setTimeout(() => {
    const b = burbuja('<span>Buscando la puerta correcta…</span> <span class="seg" aria-hidden="true"></span>');
    b.classList.add('espera');
    const t0 = performance.now();
    reloj = setInterval(() => {
      const s = Math.round((performance.now() - t0) / 1000);
      $('.seg', b).textContent = `${s} s`;
      if (s === 20) b.insertAdjacentHTML('beforeend', '<p>Está tardando un poco. Si es urgente, llama al <a href="tel:123">123</a>.</p>');
    }, 1000);
  }, 400);
  await Promise.race([ubicacionLista, new Promise((r) => setTimeout(r, 8000))]);
  const o = await orientar(mio.relato, mio.respuestas, ubicacion);
  clearTimeout(espera); clearInterval(reloj);
  $('.espera', hilo)?.remove();
  if (mio !== caso) return;
  if (o.tipo === 'pregunta') {
    if (o.emergencia && !mio.dijoUrgente) {
      burbuja(`<strong>Si estás en peligro, llama ahora:</strong><div class="lineas">${(o.lineas || ['123']).filter((n) => LINEAS[n]).map(linea).join('')}</div>`);
      mio.dijoUrgente = true;
    }
    if (o.entendimos && !mio.dijoEntendido) { burbuja(`Entiendo: ${e(o.entendimos)}`); mio.dijoEntendido = true; }
    preguntar(o);
  } else if (o.origen === 'chat') {
    const nodo = responderChat(o, hilo, Math.max(1, Math.round((performance.now() - inicio) / 1000)));
    nodo.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-a="otro"]')) { caso = null; hilo.innerHTML = ''; $('#zona-cuadro').hidden = false; $('#relato')?.focus(); }
      const op = ev.target.closest('[data-tramite]');
      if (op) elegir(op.dataset.tramite, op.dataset.titulo);
    });
    if (o.tramite && o.tramite !== 'remitir_persona') { mio.tramite = o.tramite; explorar(nodo, mio); }
    seguirConversando();
    nodo.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' });
    $('#res-titulo', nodo)?.focus({ preventScroll: true });
  } else responder(o);
}

function preguntar(p) {
  const nodo = burbuja(`<fieldset class="pregunta"><legend>${e(p.texto)}</legend>${p.ayuda ? `<p>${e(p.ayuda)}</p>` : ''}
    <div class="opciones">${p.opciones.map(([v, t]) => `<button type="button" class="btn btn--linea" value="${e(v)}">${e(t)}</button>`).join('')}</div></fieldset>`);
  nodo.scrollIntoView({ block: 'nearest' });
  $('button', nodo).focus({ preventScroll: true });
  nodo.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const texto = b.textContent;
    caso.respuestas[p.id] = b.value;
    $('.opciones', nodo).remove();
    burbuja(e(texto), 'persona');
    avanzar();
  });
}

const cita = ([id, art]) => `<li><a href="${e(NORMAS[id].url)}" target="_blank" rel="noreferrer">${e(NORMAS[id].nombre)}, ${e(art)}${icono('externo')}<span class="sr"> (abre otra página)</span></a></li>`;
const linea = (n) => `<a class="linea" href="tel:${n}">${icono('tel')}<strong>${n}</strong><span>${e(LINEAS[n].para)}</span></a>`;
const CERTEZA = {
  alta: 'Encontramos señales claras en lo que contaste.',
  media: 'Nos basamos en el tema que elegiste. Confírmalo al llegar.',
  baja: 'No tenemos certeza.',
};
const URGENTE = {
  vida: ['No tienes que pasar por esto a solas', 'Llama ahora. Te escucha una persona, es gratis y atiende todo el día.'],
  menor: ['Llama ahora para proteger a la niña o al niño', 'No necesitas pruebas para llamar.'],
  otro: ['Primero, tu seguridad', 'Si estás en peligro, llama al 123 antes de hacer cualquier trámite.'],
};

function cuerpo(o, r, p, lineas) {
  const confirma = o.remite && r.puerta !== 'persona';
  return `
    <header class="resultado__cabeza" style="--c:${p.color}">
      ${dibujo(r.puerta, 'puerta--abre')}
      <div>
        <p class="resultado__tema">${e(r.titulo)}</p>
        <h2 id="res-titulo" tabindex="-1">${r.puerta === 'persona' ? 'Habla con una persona antes de ir a una entidad' : `Toca esta puerta: ${e(r.autoridad)}`}</h2>
      </div>
    </header>
    <div class="resultado__cuerpo">
      ${confirma && o.ruta !== 'violencia_intrafamiliar' ? '<p class="confirma"><strong>Confirma con una persona antes de presentar algo.</strong> En este tipo de caso alguien debe revisar tus papeles. Un consultorio jurídico lo hace gratis.</p>' : ''}
      <section>
        <h3>Por qué</h3>
        <p>${e(r.porque)}</p>
        ${(o.notas || []).map((n) => `<p>${e(n)}</p>`).join('')}
        ${o.senales.length ? `<p class="senales">Lo que tuvimos en cuenta: ${e(o.senales.map((s) => s[0].toLowerCase() + s.slice(1)).join('; '))}. ${CERTEZA[o.certeza]}</p>` : ''}
        ${r.normas.length ? `<ul class="normas" aria-label="Normas en que se basa">${r.normas.map(cita).join('')}</ul>` : ''}
        ${r.fuente ? `<ul class="normas"><li><a href="${e(r.fuente.url)}" target="_blank" rel="noreferrer">${e(r.fuente.nombre)}${icono('externo')}</a></li></ul>` : ''}
      </section>
      <section>
        <h3>Qué hacer</h3>
        <ol class="pasos">${r.pasos.map((x) => `<li>${e(x)}</li>`).join('')}</ol>
        ${r.enlace ? `<p><a class="btn btn--azul" href="${e(r.enlace.url)}" target="_blank" rel="noreferrer">${e(r.enlace.nombre)}</a></p>` : ''}
      </section>
      <section>
        <h3>Qué llevar</h3>
        <ul class="llevar">${r.llevar.map((x) => `<li><label><input type="checkbox"> ${e(x)}</label></li>`).join('')}</ul>
        ${r.noHace ? `<p class="menor">${e(r.noHace)}</p>` : ''}
      </section>
      ${!o.emergencia && lineas.length ? `<section><h3>Si quieres hablar antes con alguien</h3><div class="lineas">${lineas.map(linea).join('')}</div></section>` : ''}
      ${p.sede ? formSede(p.sede) : ''}
      ${confirma ? '<section><h3>Quién te puede orientar gratis</h3><p>Los consultorios jurídicos de las universidades, las Casas de Justicia y la Defensoría del Pueblo, en la línea <a href="tel:018000914814">01 8000 914 814</a>.</p></section>' : ''}
      ${r.alternativa ? `<section><h3>Otra puerta posible: ${e(PUERTAS[r.alternativa.puerta].nombre.toLowerCase())}</h3><p>${e(r.alternativa.texto)}</p><ul class="normas" aria-label="Normas">${r.alternativa.normas.map(cita).join('')}</ul></section>` : ''}
    </div>`;
}

function responder(o) {
  // En violencia las líneas van siempre arriba, conteste quien conteste: reglas o agente.
  o = { ...o, emergencia: o.emergencia || o.ruta === 'violencia_intrafamiliar' };
  const r = RUTAS[o.ruta], p = PUERTAS[r.puerta];
  const lineas = [...new Set([...(o.emergencia && !o.motivo ? ['123'] : []), ...(o.lineas || []), ...(r.lineas || [])])].filter((l) => LINEAS[l]);
  const delicado = o.ruta === 'violencia_intrafamiliar' || o.motivo === 'menor';
  const vida = o.motivo === 'vida';
  const seg = Math.max(1, Math.round((performance.now() - inicio) / 1000));
  const [ut, up] = URGENTE[o.motivo] || URGENTE.otro;
  const nodo = document.createElement('article');
  nodo.className = 'resultado';
  nodo.setAttribute('aria-labelledby', 'res-titulo');
  nodo.innerHTML = `
    ${o.emergencia ? `<section class="urgente"><h2 ${vida ? 'id="res-titulo" tabindex="-1"' : ''}>${ut}</h2><p>${up}</p><div class="lineas">${lineas.map(linea).join('')}</div>${delicado ? '<button type="button" class="btn btn--linea no-imprimir" data-a="salir">Salir rápido de esta página</button>' : ''}</section>` : ''}
    ${vida ? '' : cuerpo(o, r, p, lineas)}
    <footer class="resultado__pie no-imprimir">
      <div class="acciones">
        ${'speechSynthesis' in window && !vida ? `<button type="button" class="btn btn--linea" data-a="oir">${icono('sonido')}<span>Escuchar</span></button>` : ''}
        ${vida ? '' : `<button type="button" class="btn btn--linea" data-a="imprimir">${icono('imprimir')}Imprimir</button>`}
        <button type="button" class="btn btn--linea" data-a="otro">Contar otro problema</button>
      </div>
      <p class="menor">Respuesta en ${seg} ${seg === 1 ? 'segundo' : 'segundos'}. ${o.origen === 'agente' ? 'La autoridad la sugirió un modelo de inteligencia artificial; los textos vienen de una tabla escrita por personas.' : 'La autoridad la sugirieron reglas automáticas; los textos vienen de una tabla escrita por personas.'} Es orientación, no asesoría jurídica.</p>
      <p><button type="button" class="enlace" data-a="objetar">Esta respuesta está mal</button></p>
      <div id="objecion"></div>
    </footer>`;
  if (o.otros?.length) nodo.querySelector('footer').insertAdjacentHTML('beforebegin', otrosHtml(o.otros));
  // En las rutas de comisaría, la más cercana va arriba: la persona no tiene que buscarla.
  if (r.puerta === 'comisaria') nodo.querySelector('.resultado__cabeza')?.insertAdjacentHTML('afterend', CERCA_HTML);
  hilo.append(nodo);
  nodo.addEventListener('click', (ev) => acciones(ev, o, r));
  $('#sede-form', nodo)?.addEventListener('submit', (ev) => sedes(ev, p.sede));
  $('#btn-cerca', nodo)?.addEventListener('click', () => cerca($('#cerca-caja', nodo)));
  $('#municipio', nodo)?.addEventListener('input', (ev) => { const l = $('#campo-localidad'); if (l) l.hidden = !/bogot/i.test(ev.target.value); });
  nodo.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' });
  $('#res-titulo', nodo)?.focus({ preventScroll: true });
  setTimeout(() => $('.puerta--abre', nodo)?.classList.add('abierta'), 60);
}

// Otros temas del mismo mensaje: cada uno tiene su propia puerta, y los que la tabla no cubre piden una persona.
const otrosHtml = (lista) => `<section class="otros"><h3>También mencionaste</h3><ul>${lista.map((x) => `<li><strong>${e(RUTAS[x.ruta].titulo)}</strong>: ${x.tema ? e(x.senales?.[0] || '') : `Toca: ${e(RUTAS[x.ruta].autoridad)}.`}</li>`).join('')}</ul><p class="menor">Revisa cada tema por separado.</p></section>`;

// Distancia aproximada en km: basta para ordenar comisarías dentro de Bogotá. La ubicación no sale del navegador.
const distancia = (a1, o1, a2, o2) => Math.hypot((o2 - o1) * 111 * Math.cos(((a1 + a2) / 2) * Math.PI / 180), (a2 - a1) * 111);

// El permiso de ubicación lo pide el navegador solo cuando la persona toca el botón.
const CERCA_HTML = '<section class="cerca no-imprimir"><button type="button" id="btn-cerca" class="btn btn--azul">Ver la comisaría más cercana a mí</button><div id="cerca-caja" aria-live="polite"></div></section>';

async function cerca(caja) {
  if (!navigator.geolocation) { caja.innerHTML = '<p>Tu navegador no permite usar la ubicación. Escribe tu municipio arriba.</p>'; return; }
  caja.innerHTML = '<p>Buscando la comisaría más cercana…</p>';
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    try {
      const { sedes: l, fuente } = await buscarSedes('comisarias', 'Bogotá');
      // Las coordenadas llegan como texto (buscarSedes limpia todos los campos); se convierten aquí.
      const [s] = l.map((x) => ({ ...x, lat: Number(x.lat), lon: Number(x.lon) }))
        .filter((x) => x.lat && x.lon)
        .map((x) => ({ ...x, km: distancia(coords.latitude, coords.longitude, x.lat, x.lon) }))
        .sort((a, b) => a.km - b.km);
      caja.innerHTML = s
        ? `<p>La comisaría más cercana a donde estás:</p><ul class="sedes"><li><strong>${e(s.nombre)}</strong> (a unos ${s.km.toFixed(1)} km)<br>${e(s.direccion)}${s.horario ? `<br>${e(s.horario)}` : ''}${s.telefono ? `<br>Teléfono: ${e(s.telefono)}` : ''}</li></ul>
           <!-- El mapa solo muestra la comisaría: la ubicación de la persona no va en la URL. -->
           <iframe class="cerca__mapa" title="Mapa de ${e(s.nombre)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" src="https://www.google.com/maps?q=${Number(s.lat)},${Number(s.lon)}&amp;hl=es&amp;z=16&amp;output=embed"></iframe>
           <p><a href="https://www.google.com/maps?q=${Number(s.lat)},${Number(s.lon)}" target="_blank" rel="noreferrer">Abrir en Google Maps</a></p>
           <p class="menor">Tu ubicación se usa solo en tu navegador: no se guarda ni se envía. Datos de <a href="${e(fuente.url)}" target="_blank" rel="noreferrer">${e(fuente.nombre)}</a>. Confirma antes de ir.</p>`
        : '<p>No encontramos comisarías con coordenadas.</p>';
    } catch { caja.innerHTML = '<p>No pudimos consultar los datos. Intenta de nuevo o escribe tu municipio arriba.</p>'; }
  }, () => { caja.innerHTML = '<p>No nos diste permiso de ubicación. Puedes escribir tu municipio arriba.</p>'; }, { timeout: 10000, maximumAge: 0 });
}

const NOMBRE_SEDE = { comisarias: 'comisarías', inspecciones: 'inspecciones', conciliacion: 'centros de conciliación', casas: 'Casas de Justicia' };
const formSede = (tipo) => `<section class="no-imprimir"><h3>Dónde queda</h3>
  <form id="sede-form" class="sede-form" novalidate>
    <div><label for="municipio">Municipio</label><input id="municipio" autocomplete="address-level2" aria-describedby="sedes"></div>
    ${tipo === 'inspecciones' ? `<div id="campo-localidad" hidden><label for="localidad">Localidad</label><select id="localidad"><option value="">Elige una</option>${LOCALIDADES.map((l, i) => `<option value="${i + 1}">${l}</option>`).join('')}</select></div>` : ''}
    <button class="btn btn--azul">Buscar ${NOMBRE_SEDE[tipo]}</button>
  </form><div id="sedes" aria-live="polite"></div></section>`;

async function sedes(ev, tipo) {
  ev.preventDefault();
  const m = $('#municipio').value.trim(), caja = $('#sedes');
  if (m.length < 3) { caja.innerHTML = '<p class="cuadro__error">Escribe el nombre de tu municipio.</p>'; $('#municipio').focus(); return; }
  caja.innerHTML = '<p>Buscando…</p>';
  try {
    const { sedes: l, fuente, sustituto } = await buscarSedes(tipo, m, $('#localidad')?.value);
    if (!l.length) { caja.innerHTML = `<p>No encontramos sedes en ${e(m)} en los datos públicos. Revisa cómo está escrito o pregunta en la alcaldía.</p>`; return; }
    const fila = (s) => `<li><strong>${e(s.nombre)}</strong><br>${e(s.direccion)}${s.lugar ? `<br>${e(s.lugar)}` : ''}${s.horario ? `<br>${e(s.horario)}` : ''}${s.telefono ? `<br>Teléfono: ${e(s.telefono)}` : ''}</li>`;
    caja.innerHTML = `${sustituto ? '<p>No hay un directorio nacional de inspecciones. En estas Casas de Justicia te dicen cuál te corresponde:</p>' : ''}
      <ul class="sedes">${l.slice(0, 5).map(fila).join('')}</ul>
      ${l.length > 5 ? `<details><summary>Ver ${l.length - 5} más</summary><ul class="sedes">${l.slice(5).map(fila).join('')}</ul></details>` : ''}
      <p class="menor">Datos de <a href="${e(fuente.url)}" target="_blank" rel="noreferrer">${e(fuente.nombre)}</a>. Confirma antes de ir: los horarios pueden haber cambiado.</p>`;
  } catch {
    caja.innerHTML = '<p>El directorio público no responde en este momento. Intenta más tarde o pregunta en la alcaldía de tu municipio.</p>';
  }
}

function acciones(ev, o, r) {
  const b = ev.target.closest('[data-a]');
  if (!b) return;
  const voz = window.speechSynthesis;
  switch (b.dataset.a) {
    case 'otro':
      voz?.cancel(); caso = null; hilo.innerHTML = '';
      $('#zona-cuadro').hidden = false; $('#relato').focus();
      break;
    case 'imprimir': print(); break;
    case 'salir': voz?.cancel(); location.replace('https://www.google.com'); break;
    case 'oir': {
      const et = $('span', b);
      if (voz.speaking) { voz.cancel(); et.textContent = 'Escuchar'; return; }
      const u = new SpeechSynthesisUtterance([o.emergencia ? 'Si estás en peligro, llama al uno, dos, tres.' : '', `${r.autoridad}.`, r.porque, 'Qué hacer.', ...r.pasos, 'Qué llevar.', ...r.llevar.map((x) => `${x}.`)].join(' '));
      u.lang = 'es-CO'; u.onend = () => { et.textContent = 'Escuchar'; };
      voz.speak(u); et.textContent = 'Detener';
      break;
    }
    case 'objetar': objetar(o); break;
  }
}

function objetar(o) {
  $('#objecion').innerHTML = `<form class="objecion" novalidate><label for="motivo-obj">¿Qué está mal?</label>
    <select id="motivo-obj"><option>La autoridad no es la correcta</option><option>Faltó decir que llamara a emergencias</option><option>No se entiende</option><option>La dirección o el teléfono están mal</option></select>
    <button class="btn btn--azul">Registrar revisión</button></form>`;
  $('#motivo-obj').focus();
  $('.objecion').addEventListener('submit', (x) => {
    x.preventDefault();
    // Solo ruta y motivo. El relato nunca se guarda.
    const l = JSON.parse(localStorage.getItem('objeciones') || '[]');
    l.push({ ruta: o.ruta, origen: o.origen, motivo: $('#motivo-obj').value, cuando: new Date().toISOString() });
    localStorage.setItem('objeciones', JSON.stringify(l));
    $('#objecion').innerHTML = '<p>Revisión registrada en este equipo. El prototipo todavía no la envía a nadie. No guardamos lo que contaste.</p>';
    anunciar('Revisión registrada');
  });
}
