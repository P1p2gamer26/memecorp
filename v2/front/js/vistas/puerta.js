import { $, e, icono, anunciar, copiar } from '../util.js';
import { api } from '../api.js';
import { cuadro, conectarCuadro } from './cuadro.js';
import { HECHOS, nombreHecho, valorHecho, CANAL } from '../etiquetas.js';
import { sello, fichas, contarRespaldo } from '../citas.js';

export const titulo = '¿A qué puerta toco?';
export const descripcion = 'Cuenta tu problema con tus palabras y te decimos a qué autoridad ir, qué hacer paso a paso y qué norma lo respalda.';
let hilo, caso;

// Al imprimir (con el botón o con Ctrl+P) se abren las normas de la hoja de ruta, para que salgan en papel.
let abiertas = [];
addEventListener('beforeprint', () => { abiertas = [...document.querySelectorAll('.resultado-v2 details.sello-norma:not([open])')]; abiertas.forEach((d) => { d.open = true; }); });
addEventListener('afterprint', () => { abiertas.forEach((d) => { d.open = false; }); abiertas = []; });

export function montar(main, _sub, relatoPrevio = '') {
  caso = null;
  main.innerHTML = `<div class="ancho ancho--lectura charla">
    <div class="bienvenida">
      <img class="bienvenida__personaje" src="img/puerta-personaje.webp" alt="" width="112" height="112">
      <div><h1 tabindex="-1">¿A qué puerta toco?</h1>
      <p class="entrada-v2">Cuéntanos qué pasa con tus palabras. Te decimos a qué autoridad ir y qué hacer, paso a paso.</p></div>
    </div>
    <div id="hilo" class="hilo" role="log" aria-label="Conversación"></div>
    <div id="zona-cuadro">${cuadro({ id: 'relato' })}</div>
  </div>`;
  hilo = $('#hilo');
  conectarCuadro(main, nuevo);
  // Relato que viene de la portada: se envía de una vez, como en la V1.
  const pendiente = sessionStorage.getItem('relato-pendiente');
  sessionStorage.removeItem('relato-pendiente');
  burbuja('Hola. ¿Qué te pasa? Por ejemplo: «el papá de mi hijo no da la cuota».');
  if (pendiente && !relatoPrevio) { nuevo(pendiente); return; }
  if (relatoPrevio) {
    const c = $('#relato');
    c.value = relatoPrevio;
    c.dispatchEvent(new Event('input'));
    c.focus();
    c.setSelectionRange(c.value.length, c.value.length);
  }
}

function burbuja(html, quien = 'sistema') {
  hilo.insertAdjacentHTML('beforeend', `<div class="burbuja burbuja--${quien}"><span class="sr">${quien === 'persona' ? 'Tú:' : 'Sistema:'} </span>${html}</div>`);
  return hilo.lastElementChild;
}

// Mientras el motor trabaja: aviso que cambia si tarda, para que la persona sepa que sigue en marcha.
async function esperar(promesa) {
  const b = burbuja('<span class="espera__texto">Buscando la puerta correcta…</span>');
  b.classList.add('espera');
  hilo.setAttribute('aria-busy', 'true');
  const lento = setTimeout(() => { $('.espera__texto', b).textContent = 'Seguimos: estamos revisando las reglas que aplican a tu caso…'; }, 6000);
  const r = await promesa;
  clearTimeout(lento);
  b.remove();
  hilo.removeAttribute('aria-busy');
  return r;
}

async function nuevo(relato) {
  caso = { relato, t0: performance.now(), preguntas: 0 };
  $('#zona-cuadro').hidden = true;
  burbuja(e(relato), 'persona');
  pedir(() => api('POST', '/api/orientar', { relato }));
}

async function pedir(llamada) {
  mostrar(await esperar(llamada()), llamada);
}

function empezarDeNuevo(conRelato) {
  location.hash = '#/puerta';
  montar($('#contenido'), '', conRelato ? caso?.relato ?? '' : '');
  if (!conRelato) $('#relato')?.focus();
}

function mostrar(o, llamada) {
  if (o.error) return fallo(o, llamada);
  caso.last = o;
  const alerta = o.protection && !caso.protegido ? burbuja(proteccion(o.protection)) : null;
  if (alerta) caso.protegido = true;
  if (o.outcome === 'ASK') return preguntar(o);
  const segundos = ((performance.now() - caso.t0) / 1000).toFixed(1);
  const b = burbuja(o.outcome === 'ANSWER' ? respuesta(o, segundos) : revision(o));
  conectar(b, o);
  $('.autoridad', b)?.focus({ preventScroll: true });
  // Si hay riesgo, lo primero que se ve es «Primero, tu seguridad».
  (alerta ?? b).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  anunciar(o.outcome === 'ANSWER' ? `Tu puerta: ${o.authority.name}` : 'Una persona va a revisar tu caso');
}

// Un error dice qué pasó y qué hacer: reintentar si fue la conexión, o volver a contar con lo escrito.
function fallo(o, llamada) {
  const red = o.status === 0 || o.status >= 500;
  const caduco = o.status === 410;
  const b = burbuja(`<p>${e(o.error)}</p><div class="opciones">
    ${red && llamada ? '<button type="button" class="btn btn--azul" data-a="reintentar">Intentar de nuevo</button>' : ''}
    ${caso && (caduco || red) ? '<button type="button" class="btn btn--linea" data-a="corregir">Volver a contar mi caso</button>' : ''}</div>`);
  b.addEventListener('click', (ev) => {
    const a = ev.target.closest('[data-a]');
    if (!a) return;
    b.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    if (a.dataset.a === 'reintentar') pedir(llamada);
    else empezarDeNuevo(true);
  });
  if (!caso || (!red && !caduco)) {
    $('#zona-cuadro').hidden = false;
    if (caso?.relato && !$('#relato').value) { $('#relato').value = caso.relato; $('#relato').dispatchEvent(new Event('input')); }
    $('#relato').focus();
  } else b.querySelector('button')?.focus();
}

function proteccion(p) {
  return `<div class="urgente" role="alert"><h2>Primero, tu seguridad</h2><p>${e(p.notice)}</p>
    ${p.steps.map((s) => `<p class="proteccion-paso"><strong>${e(s.authority)}.</strong> ${e(s.text)}</p>${sello(s.legalBasis)}`).join('')}
    <p class="urgente__linea">Fiscalía: línea gratuita <a href="tel:122">122</a> desde celular, 24 horas.</p></div>`;
}

function preguntar(o) {
  const q = o.question;
  caso.preguntas += 1;
  const n = caso.preguntas, max = n + Math.max(0, o.questionsLeft ?? 0);
  const b = burbuja(`<p class="progreso-pregunta">Pregunta ${n} de máximo ${max}</p>
    <p class="pregunta-v2">${e(q.text)}</p>
    <div class="opciones" role="group" aria-label="${e(q.text)}">${q.options.map((op, i) => `<button type="button" class="btn btn--linea" data-i="${i}">${e(op.label)}</button>`).join('')}</div>
    <p class="opciones-otra"><button type="button" class="btn-texto" data-i="-1">No sé</button></p>`);
  b.querySelector('button')?.focus();
  b.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-i]');
    if (!btn || btn.disabled) return;
    const i = Number(btn.dataset.i);
    b.querySelectorAll('[data-i]').forEach((x) => { x.disabled = true; });
    btn.classList.add('elegida');
    $('.cambiar', hilo)?.remove();
    const yo = burbuja(e(i < 0 ? 'No sé' : q.options[i].label), 'persona');
    // El motor no permite responder dos veces la misma pregunta: para corregir se vuelve a contar con más detalle.
    yo.insertAdjacentHTML('afterend', '<p class="cambiar"><button type="button" class="btn-texto" data-a="corregir">¿Te equivocaste? Vuelve a contar tu caso con más detalle</button></p>');
    hilo.querySelector('.cambiar button').addEventListener('click', () => empezarDeNuevo(true));
    await pedir(() => api('POST', '/api/orientar/responder', { turnId: o.turnId, value: i < 0 ? null : q.options[i].value }));
  });
}

function entendimos(facts) {
  const filas = Object.entries(facts ?? {}).filter(([k, v]) => HECHOS[k] && !(v === false && ['violenceRisk', 'lockedOut', 'againstPublicEntity'].includes(k)));
  return filas.length ? `<dl class="hechos">${filas.map(([k, v]) => `<div><dt>${e(nombreHecho(k))}</dt><dd>${e(valorHecho(k, v))}</dd></div>`).join('')}</dl>` : '<p>No identificamos hechos claros.</p>';
}

function conciliacion(c) {
  if (!c || c.status === 'NOT_APPLICABLE') return '';
  const excepciones = (c.exceptions ?? []).map((x) => `<p>${e(x.text)}</p>${sello(x.legalBasis)}`).join('');
  if (!c.text) return excepciones ? `<details class="bloque-plegable"><summary>¿Cuándo puedes ir directo al juez sin conciliar?</summary>${excepciones}</details>` : '';
  const t = { REQUIRED: 'Antes de demandar: intenta conciliar', FULFILLED: 'La conciliación ya está cumplida', EXEMPT: 'No necesitas conciliar antes' }[c.status];
  // Solo la conciliación obligatoria cambia el camino: va destacada. Cumplida o exenta queda como una nota discreta.
  if (c.status !== 'REQUIRED') return `<div class="nota-ok"><p><span aria-hidden="true">✓ </span><strong>${t}.</strong> ${e(c.text)}</p>${sello(c.legalBasis)}</div>`;
  return `<div class="bloque bloque--required"><h3>${t}</h3><p>${e(c.text)}</p>${sello(c.legalBasis)}${excepciones ? `<details class="secundario"><summary>Excepciones</summary>${excepciones}</details>` : ''}</div>`;
}

function paso(s) {
  const canales = s.channels?.length ? `<span class="paso__canal">${s.channels.map((c) => (c.url ? `<a href="${e(c.url)}" rel="noreferrer" target="_blank">${e(c.text ?? c.sourceTitle)}${icono('externo')}<span class="sr"> (abre en otra pestaña)</span></a>` : e(c.text ?? c.sourceTitle))).join(' · ')}</span>` : '';
  // Algunos pasos ya empiezan con su condición («Si hay hijos: …»): no se repite.
  const si = s.if && !s.text.toLowerCase().startsWith(`si ${s.if.toLowerCase()}`);
  return `<li>${si ? `<span class="paso__si">Si ${e(s.if)}:</span> ` : ''}${e(s.text)}${canales}${sello(s.legalBasis)}</li>`;
}

function respuesta(o, segundos) {
  const a = o.authority;
  return `<article class="resultado-v2" aria-labelledby="puerta-${e(o.decisionId)}">
    <div class="puerta-v2">
      <p class="etiqueta">Tu puerta</p>
      <h2 class="autoridad" id="puerta-${e(o.decisionId)}" tabindex="-1">${e(a.name)}</h2>
      ${a.before ? `<div class="puerta-v2__ruta"><p><strong>Antes:</strong> ${e(a.before.name)}</p>${sello(a.before.legalBasis)}</div>` : ''}
      ${a.next ? `<div class="puerta-v2__ruta"><p><strong>Si no hay acuerdo:</strong> ${e(a.next.name)}</p>${sello(a.next.legalBasis)}</div>` : ''}
      ${a.amount ? `<details class="secundario"><summary>¿Por qué este juez?</summary><p>${e(a.amount.text)}</p>${fichas(a.amount.legalBasis)}</details>` : ''}
      ${respaldo(o)}
    </div>
    ${o.parallelReview ? '<p class="aviso-paralelo">Por seguridad, una persona del equipo también va a revisar tu caso. Abajo puedes dejar cómo contactarte.</p>' : ''}
    <section class="hoja"><h3>Qué hacer</h3><ol class="pasos-v2">${o.steps.map(paso).join('')}</ol></section>
    ${conciliacion(o.conciliation)}
    <div class="acciones no-imprimir">
      <button type="button" class="btn btn--linea" data-a="imprimir">${icono('imprimir')}Imprimir</button>
      <button type="button" class="btn btn--linea" data-a="copiar">${icono('copiar')}Copiar la hoja de ruta</button>
      <button type="button" class="btn-texto" data-a="otro">Contar otro caso</button>
    </div>
    ${o.parallelReview ? formularioCaso(o) : ''}
    <p class="menor aviso-legal">${e(o.disclaimer)}</p>
    <details class="porque secundario no-imprimir"><summary>Por qué te dimos esta respuesta</summary>
      <h3>Lo que entendimos de tu relato</h3>${entendimos(o.facts)}
      <h3>Lo que dice la norma sobre esta puerta</h3>${fichas(o.legalBasis)}
      <p class="menor">Un modelo de lenguaje solo extrae los hechos; la autoridad la eligen reglas escritas, que citan la ley.</p>
    </details>
    ${tecnico(o, `<li>Regla que decidió: <code>${e(o.ruleId)}</code>${o.variant ? ' (variante: ya concilió)' : ''}</li><li>Tiempo total de la conversación: ${e(segundos)} s</li>`)}
  </article>`;
}

function revision(o) {
  return `<article class="resultado-v2 resultado-v2--revision" aria-labelledby="rev-${e(o.decisionId)}">
    <div class="puerta-v2 puerta-v2--persona">
      <p class="etiqueta">Revisión de una persona</p>
      <h2 class="autoridad" id="rev-${e(o.decisionId)}" tabindex="-1">Una persona va a revisar tu caso</h2>
      <p>Con lo que nos contaste no podemos decirte la puerta con seguridad, y no queremos adivinar. Una persona del equipo lo lee y te dice a qué autoridad ir.</p>
    </div>
    ${formularioCaso(o)}
    <div class="acciones no-imprimir"><button type="button" class="btn btn--linea" data-a="corregir">Contar mi caso con más detalle</button><button type="button" class="btn-texto" data-a="otro">Contar otro caso</button></div>
    <p class="menor aviso-legal">${e(o.disclaimer)}</p>
    <details class="porque secundario"><summary>Lo que entendimos de tu relato</summary>${entendimos(o.facts)}${fichas(o.referral.legalBasis)}</details>
    ${tecnico(o, '')}
  </article>`;
}

// Línea discreta bajo la autoridad: cuántas citas oficiales respaldan esta respuesta. Lleva a «Por qué…».
function respaldo(o) {
  const a = o.authority, c = o.conciliation ?? {};
  const { citas, normas } = contarRespaldo([o.legalBasis, a.before?.legalBasis, a.next?.legalBasis, a.amount?.legalBasis, c.legalBasis,
    ...(c.exceptions ?? []).map((x) => x.legalBasis), ...o.steps.map((s) => s.legalBasis)]);
  if (!citas) return '';
  return `<p class="respaldo"><span aria-hidden="true">✓ </span>Respaldado por ${citas === 1 ? '1 cita' : `${citas} citas`} de ${normas === 1 ? '1 norma oficial' : `${normas} normas oficiales`}, verificadas palabra por palabra. <button type="button" class="btn-texto respaldo__ver no-imprimir" data-a="porque">Por qué esta respuesta</button></p>`;
}

function tecnico(o, extra) {
  return `<details class="tecnico secundario no-imprimir"><summary>Datos técnicos y verificación</summary>
    <ul class="menor">${extra}<li>Reglas: versión ${e(o.rulesetVersion)}</li><li>Entendió el relato: ${e(o.extractor.fallback ? 'extractor por palabras clave (respaldo)' : o.extractor.model)} · prompt ${e(o.extractor.promptVersion)}</li></ul>
    <div class="verificar"><p class="menor">Cada decisión queda en un registro que nadie puede editar. Puedes comprobar que esta no fue alterada y que el motor da hoy la misma respuesta.</p>
      <button type="button" class="btn btn--linea" data-a="verificar" data-id="${e(o.decisionId)}">Verificar esta decisión</button><div class="verificar__res" aria-live="polite"></div></div>
  </details>`;
}

function formularioCaso(o) {
  const id = e(o.decisionId);
  return `<form class="form-caso" data-decision="${id}" novalidate>
    <h3>Abre tu caso</h3>
    <p>Te damos un código y te contactamos en máximo <strong>${e(o.referral?.etaHours ?? 24)} horas</strong>.</p>
    <p class="menor">También puedes ir en persona. ${e(o.referral?.inPerson ?? 'Atención presencial: la Personería de tu municipio o un consultorio jurídico gratuito.')}</p>
    <label for="canal-${id}">¿Cómo te contactamos?</label>
    <select id="canal-${id}" name="channel"><option value="whatsapp">WhatsApp</option><option value="llamada">Llamada</option><option value="correo">Correo</option><option value="presencial">Prefiero ir en persona</option></select>
    <div class="campo-contacto">
      <label for="contacto-${id}">Tu número de celular</label>
      <input id="contacto-${id}" name="contact" maxlength="120" autocomplete="off" inputmode="tel" aria-describedby="contacto-${id}-ayuda contacto-${id}-error">
      <p class="menor" id="contacto-${id}-ayuda">Se guarda cifrado, aparte de tu caso, y se borra al cerrarlo. En este prototipo usa datos de prueba.</p>
      <p class="cuadro__error" id="contacto-${id}-error" role="alert"></p>
    </div>
    <label class="check"><input type="checkbox" name="consent"> Autorizo que la persona que revisa lea lo que conté. Se guarda cifrado y se borra al resolver el caso o a las 72 horas.</label>
    <p class="cuadro__error form-caso__error" role="alert"></p>
    <button type="submit" class="btn btn--azul">Abrir caso</button>
  </form>`;
}

// Texto plano para pegar en un chat o una nota: la puerta, los pasos y de dónde sale cada uno.
function textoHoja(o) {
  const a = o.authority;
  const l = [`¿A qué puerta toco? Hoja de ruta`, '', `Tu puerta: ${a.name}`];
  if (a.before) l.push(`Antes: ${a.before.name}`);
  if (a.next) l.push(`Si no hay acuerdo: ${a.next.name}`);
  l.push('', 'Qué hacer:');
  o.steps.forEach((s, i) => {
    l.push(`${i + 1}. ${s.if ? `Si ${s.if}: ` : ''}${s.text}`);
    (s.channels ?? []).forEach((c) => l.push(`   ${c.text ?? c.sourceTitle}${c.url ? `: ${c.url}` : ''}`));
    (s.legalBasis ?? []).forEach((c) => l.push(`   Norma: ${c.norm ?? c.sourceTitle}${c.articleLabel ? `, ${c.articleLabel}` : ''}${c.url ? ` (${c.url})` : ''}`));
  });
  l.push('', o.disclaimer);
  return l.join('\n');
}

const CONTACTO = {
  whatsapp: ['Tu número de WhatsApp', 'tel', (v) => v.replace(/\D/g, '').length >= 7, 'Escribe un número de celular, solo con dígitos. Por ejemplo: 300 123 4567.'],
  llamada: ['Tu número de teléfono', 'tel', (v) => v.replace(/\D/g, '').length >= 7, 'Escribe un número de teléfono, solo con dígitos. Por ejemplo: 300 123 4567.'],
  correo: ['Tu correo', 'email', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Escribe un correo completo. Por ejemplo: nombre@correo.com.'],
};

function conectar(b, o) {
  b.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-a]');
    if (!a) return;
    const accion = a.dataset.a;
    if (accion === 'otro') return empezarDeNuevo(false);
    if (accion === 'corregir') return empezarDeNuevo(true);
    if (accion === 'imprimir') return print();
    if (accion === 'porque') { const d = $('details.porque', b); if (d) { d.open = true; $('summary', d).focus(); d.scrollIntoView({ block: 'start' }); } return; }
    if (accion === 'copiar') { if (await copiar(textoHoja(o), 'Hoja de ruta copiada')) { a.lastChild.textContent = 'Copiada'; setTimeout(() => { a.lastChild.textContent = 'Copiar la hoja de ruta'; }, 2500); } return; }
    if (accion === 'copiar-codigo') { copiar(a.dataset.codigo, 'Código copiado'); return; }
    if (accion === 'verificar') {
      const res = $('.verificar__res', b);
      a.disabled = true;
      res.textContent = 'Verificando…';
      const v = await api('GET', `/api/decisiones/${encodeURIComponent(a.dataset.id)}/verificar`);
      a.disabled = false;
      if (v.error) { res.textContent = v.error; return; }
      res.innerHTML = `<p class="${v.ok ? 'ok' : 'mal'}"><strong>${v.ok ? '✓ Decisión verificada' : '✗ La verificación falló'}</strong></p>
        <ul class="menor"><li>${v.chain.ok ? '✓' : '✗'} Registro encadenado: es la entrada ${e(v.chain.length)} de la cadena y ningún eslabón anterior fue alterado.</li>
        ${v.replay ? `<li>${v.replay.ok ? '✓' : '✗'} Replay: el motor, con los mismos hechos y las reglas ${e(o.rulesetVersion)} (huella ${e(o.rulesetHash.slice(0, 12))}…), da la misma decisión${v.replay.why ? `: ${e(v.replay.why)}` : ''}.</li>` : ''}
        <li>Huella: <code>${e(v.hash.slice(0, 16))}…</code></li></ul><p class="menor">${e(v.note)}</p>`;
    }
  });
  const f = $('form.form-caso', b);
  if (!f) return;
  const canal = f.elements.channel, contacto = f.elements.contact;
  const campo = $('.campo-contacto', f), errC = $(`#${contacto.id}-error`, f);
  const ajustar = () => {
    const c = CONTACTO[canal.value];
    campo.hidden = !c; contacto.disabled = !c;
    if (c) { $('label', campo).textContent = c[0]; contacto.inputMode = c[1]; contacto.type = c[1] === 'email' ? 'email' : 'text'; }
    errC.textContent = ''; contacto.removeAttribute('aria-invalid');
  };
  canal.addEventListener('change', ajustar);
  ajustar();
  contacto.addEventListener('input', () => { if (errC.textContent) { errC.textContent = ''; contacto.removeAttribute('aria-invalid'); } });
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('.form-caso__error', f);
    err.textContent = '';
    const c = CONTACTO[canal.value];
    if (c && !c[2](contacto.value.trim())) { errC.textContent = c[3]; contacto.setAttribute('aria-invalid', 'true'); contacto.focus(); return; }
    const enviar = $('button[type="submit"]', f);
    enviar.disabled = true; enviar.textContent = 'Abriendo tu caso…';
    const body = { decisionId: f.dataset.decision, channel: canal.value, contact: contacto.value, consentRelato: f.elements.consent.checked, relato: f.elements.consent.checked ? caso.relato : undefined };
    const r = await api('POST', '/api/casos', body);
    if (r.error) { err.textContent = r.error; enviar.disabled = false; enviar.textContent = 'Abrir caso'; return; }
    f.outerHTML = `<div class="bloque bloque--fulfilled codigo-caso" tabindex="-1"><h3>Tu caso quedó abierto</h3>
      <p class="codigo-caso__fila"><span class="codigo">${e(r.code)}</span> <button type="button" class="btn btn--linea btn--chico no-imprimir" data-a="copiar-codigo" data-codigo="${e(r.code)}">${icono('copiar')}Copiar código</button></p>
      <p>Guárdalo. ${r.channel === 'presencial' ? '' : `Te contactamos por ${e(CANAL[r.channel] ?? r.channel)} en máximo <strong>${e(r.etaHours)} horas</strong>. `}Puedes ver cómo va en <a href="#/caso/${e(r.code)}">Consultar mi caso</a>.</p>
      <p>Si prefieres, ve en persona: ${e(r.inPerson.text)}</p>${sello(r.inPerson.legalBasis)}</div>`;
    $('.codigo-caso', b)?.focus();
    anunciar(`Tu código de caso es ${r.code.split('').join(' ')}`);
  });
}
