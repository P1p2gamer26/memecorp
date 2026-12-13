import { $, e, icono, anunciar } from '../util.js';
import { api } from '../api.js';
import { cuadro, conectarCuadro } from './cuadro.js';

export const titulo = '¿A qué puerta toco?';
let hilo, caso;

const HECHOS = {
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
const valor = (k, v) => (typeof v === 'boolean' ? (v ? 'sí' : 'no') : HECHOS[k]?.[1]?.[v] ?? (/Cop$/.test(k) ? pesos(v) : String(v)));

export function montar(main) {
  caso = null;
  main.innerHTML = `<div class="ancho ancho--lectura charla">
    <h1 tabindex="-1">¿A qué puerta toco?</h1>
    <p class="entrada-v2">Cuéntanos tu problema con tus palabras. Te decimos a qué autoridad ir y qué hacer, paso a paso, con lo que dice la ley en cada paso. Si hace falta, te hacemos hasta 5 preguntas; si con eso no sabemos tu puerta, una persona revisa tu caso.</p>
    <div id="hilo" class="hilo" role="log" aria-label="Conversación"></div>
    <div id="zona-cuadro">${cuadro({ id: 'relato' })}</div>
  </div>`;
  hilo = $('#hilo');
  $('#relato').setAttribute('maxlength', '2000');
  conectarCuadro(main, nuevo);
  burbuja('Hola. ¿Qué te pasa? Por ejemplo: «el inquilino no me paga hace 3 meses» o «el papá de mi hijo no da la cuota».');
}

function burbuja(html, quien = 'sistema') {
  hilo.insertAdjacentHTML('beforeend', `<div class="burbuja burbuja--${quien}"><span class="sr">${quien === 'persona' ? 'Tú:' : 'Sistema:'} </span>${html}</div>`);
  return hilo.lastElementChild;
}

async function esperar(promesa) {
  const b = burbuja('<span>Buscando la puerta correcta…</span>');
  b.classList.add('espera');
  const t0 = performance.now();
  const r = await promesa;
  b.remove();
  return { r, ms: Math.round(performance.now() - t0) };
}

async function nuevo(relato) {
  caso = { relato, t0: performance.now() };
  $('#zona-cuadro').hidden = true;
  burbuja(e(relato), 'persona');
  const { r } = await esperar(api('POST', '/api/orientar', { relato }));
  mostrar(r);
}

function otraVez() {
  return `<p class="no-imprimir"><button type="button" class="btn btn--linea" data-a="otro">Contar otro caso</button></p>`;
}

function mostrar(o) {
  if (o.error) {
    burbuja(`<p>${e(o.error)}</p>`);
    $('#zona-cuadro').hidden = false;
    $('#relato').focus();
    return;
  }
  caso.last = o;
  if (o.protection && !caso.protegido) { caso.protegido = true; burbuja(proteccion(o.protection)); }
  if (o.outcome === 'ASK') return preguntar(o);
  const segundos = ((performance.now() - caso.t0) / 1000).toFixed(1);
  const b = burbuja(o.outcome === 'ANSWER' ? respuesta(o, segundos) : revision(o));
  conectar(b, o);
  anunciar(o.outcome === 'ANSWER' ? `Debes ir a: ${o.authority.name}` : 'Una persona revisará tu caso');
}

function proteccion(p) {
  return `<div class="urgente" role="alert"><h2>Primero, tu seguridad</h2><p>${e(p.notice)}</p>
    ${p.steps.map((s) => `<p class="proteccion-paso"><strong>${e(s.authority)}.</strong> ${e(s.text)}</p>${citas(s.legalBasis, true)}`).join('')}
    <p>Fiscalía: línea gratuita <a class="enlace-claro" href="tel:122">122</a> desde celular, 24 horas.</p></div>`;
}

function preguntar(o) {
  const q = o.question;
  const b = burbuja(`<p class="pregunta-v2">${e(q.text)}</p>
    <div class="opciones" role="group" aria-label="${e(q.text)}">${q.options.map((op, i) => `<button type="button" class="btn btn--linea" data-i="${i}">${e(op.label)}</button>`).join('')}
    <button type="button" class="btn btn--linea" data-i="-1">No sé</button></div>`);
  b.querySelector('button')?.focus();
  b.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-i]');
    if (!btn) return;
    const i = Number(btn.dataset.i);
    b.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    burbuja(e(i < 0 ? 'No sé' : q.options[i].label), 'persona');
    const { r } = await esperar(api('POST', '/api/orientar/responder', { turnId: o.turnId, value: i < 0 ? null : q.options[i].value }));
    mostrar(r);
  });
}

function citas(list = [], claro = false) {
  if (!list.length) return '';
  return `<ul class="citas${claro ? ' citas--claro' : ''}">${list.map((c) => `<li><blockquote>«${e(c.quote)}»</blockquote>
    <p class="menor">${e(c.norm ?? c.sourceTitle)}${c.articleLabel ? `, ${e(c.articleLabel)}` : ''} · <span class="fuente-id">${e(c.sourceId)}</span>${c.url ? ` · <a href="${e(c.url)}" rel="noreferrer" target="_blank">texto oficial${icono('externo')}</a>` : ''}${c.consultedAt ? ` · consultado ${e(c.consultedAt)}` : ''}</p></li>`).join('')}</ul>`;
}

function ley(list = []) {
  return list.length ? `<details class="ley"><summary>Lo que dice la ley</summary>${citas(list)}</details>` : '';
}

function entendimos(facts) {
  const filas = Object.entries(facts ?? {}).filter(([k, v]) => HECHOS[k] && !(v === false && ['violenceRisk', 'lockedOut', 'againstPublicEntity'].includes(k)));
  return filas.length ? `<dl class="hechos">${filas.map(([k, v]) => `<div><dt>${e(HECHOS[k][0])}</dt><dd>${e(valor(k, v))}</dd></div>`).join('')}</dl>` : '<p>No identificamos hechos claros.</p>';
}

function conciliacion(c) {
  if (!c || c.status === 'NOT_APPLICABLE') return '';
  if (!c.text) return c.exceptions?.length ? `<details class="bloque"><summary>¿Cuándo puedes ir directo al juez sin conciliar?</summary>${c.exceptions.map((x) => `<p>${e(x.text)}</p>${citas(x.legalBasis)}`).join('')}</details>` : '';
  const titulo = { REQUIRED: 'Antes de demandar: intenta conciliar', FULFILLED: 'La conciliación ya está cumplida', EXEMPT: 'No necesitas conciliar antes' }[c.status];
  return `<div class="bloque bloque--${c.status.toLowerCase()}"><h3>${titulo}</h3><p>${e(c.text)}</p>${c.exceptions?.length ? `<details><summary>Excepciones</summary>${c.exceptions.map((x) => `<p>${e(x.text)}</p>${citas(x.legalBasis)}`).join('')}</details>` : ''}${citas(c.legalBasis)}</div>`;
}

function respuesta(o, segundos) {
  const a = o.authority;
  return `<article class="resultado-v2">
    <p class="etiqueta">Tu puerta</p>
    <h2 class="autoridad">${e(a.name)}</h2>
    ${a.amount ? `<details class="menor"><summary>¿Por qué este juez?</summary><p>${e(a.amount.text)}</p>${citas(a.amount.legalBasis)}</details>` : ''}
    ${a.before ? `<div class="bloque"><h3>Antes de ir al juez</h3><p>${e(a.before.name)}</p>${ley(a.before.legalBasis)}</div>` : ''}
    ${a.next ? `<div class="bloque"><h3>Si no hay acuerdo</h3><p>${e(a.next.name)}</p>${ley(a.next.legalBasis)}</div>` : ''}
    <h3>Qué hacer</h3><ol class="pasos-v2">${o.steps.map((s) => `<li>${s.if ? `<span class="menor">Si ${e(s.if)}: </span>` : ''}${e(s.text)}${s.channels?.length ? `<span class="menor"> · ${s.channels.map((c) => (c.url ? `<a href="${e(c.url)}" rel="noreferrer" target="_blank">${e(c.text ?? c.sourceTitle)}</a>` : e(c.text ?? c.sourceTitle))).join(', ')}</span>` : ''}${ley(s.legalBasis)}</li>`).join('')}</ol>
    ${conciliacion(o.conciliation)}
    <details class="porque"><summary>¿Por qué?</summary>
      <h3>Lo que entendimos</h3>${entendimos(o.facts)}
      <h3>La regla que decidió</h3><p><code>${e(o.ruleId)}</code>${o.variant ? ' (variante: ya concilió)' : ''} · ruleset ${e(o.rulesetVersion)}</p>
      <h3>Lo que dice la norma sobre esta puerta</h3>${citas(o.legalBasis)}
      <p class="menor">Entendió el relato: ${e(o.extractor.fallback ? 'extractor por palabras clave (respaldo)' : o.extractor.model)} · prompt ${e(o.extractor.promptVersion)}. El modelo solo extrae hechos; la autoridad la eligen las reglas.</p>
    </details>
    ${o.parallelReview ? `<div class="bloque bloque--required"><h3>Una persona también revisará tu caso</h3><p>Por seguridad, además de esta orientación, una persona del equipo revisa el caso.</p></div>${formularioCaso(o)}` : ''}
    <p class="menor aviso-legal">${e(o.disclaimer)}</p>
    <p class="menor">Tiempo total de la conversación: ${e(segundos)} s.</p>
    ${verificar(o)}
    ${otraVez()}
  </article>`;
}

function revision(o) {
  return `<article class="resultado-v2 resultado-v2--revision">
    <p class="etiqueta">Revisión de una persona</p>
    <h2 class="autoridad">Te conecto con una persona que revise tu caso</h2>
    <p>Una persona del equipo revisa tu caso y te dice a qué autoridad ir. Abre tu caso para recibir un código y que te contactemos.</p>
    ${formularioCaso(o)}
    <details class="porque"><summary>¿Qué pasa ahora?</summary>
      <p>Una persona lee los datos de tu caso y te responde por el canal que elijas. Mientras tanto, puedes ir en persona a la Personería o a un consultorio jurídico gratuito.</p>
      <h3>Lo que entendimos</h3>${entendimos(o.facts)}
      ${citas(o.referral.legalBasis)}
    </details>
    <p class="menor aviso-legal">${e(o.disclaimer)}</p>
    ${verificar(o)}
    ${otraVez()}
  </article>`;
}

function formularioCaso(o) {
  return `<form class="form-caso" data-decision="${e(o.decisionId)}" novalidate>
    <h3>Abre tu caso</h3>
    <p>Te damos un código y te contactamos en máximo <strong>${e(o.referral?.etaHours ?? 24)} horas</strong>. También puedes ir en persona: ${e(o.referral?.inPerson ?? 'la Personería de tu municipio o un consultorio jurídico gratuito.')}</p>
    <label for="canal-${e(o.decisionId)}">¿Cómo te contactamos?</label>
    <select id="canal-${e(o.decisionId)}" name="channel"><option value="whatsapp">WhatsApp</option><option value="llamada">Llamada</option><option value="correo">Correo</option><option value="presencial">Prefiero ir en persona</option></select>
    <label for="contacto-${e(o.decisionId)}">Tu número o correo <span class="menor">(se guarda cifrado y aparte, y se borra al cerrar el caso; usa datos de prueba en este prototipo)</span></label>
    <input id="contacto-${e(o.decisionId)}" name="contact" maxlength="120" autocomplete="off">
    <label class="check"><input type="checkbox" name="consent"> Autorizo que la persona que revisa lea lo que conté. Se guarda cifrado y se borra al resolver el caso o a las 72 horas.</label>
    <p class="cuadro__error" role="alert"></p>
    <button type="submit" class="btn btn--azul">Abrir caso</button>
  </form>`;
}

function verificar(o) {
  return `<div class="verificar no-imprimir"><button type="button" class="btn btn--linea" data-a="verificar" data-id="${e(o.decisionId)}">Verificar esta decisión</button><div class="verificar__res" aria-live="polite"></div></div>`;
}

function conectar(b, o) {
  b.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-a]');
    if (!a) return;
    if (a.dataset.a === 'otro') { location.hash = '#/'; montar($('#contenido')); return; }
    if (a.dataset.a === 'verificar') {
      const res = $('.verificar__res', b);
      a.disabled = true;
      res.textContent = 'Verificando…';
      const v = await api('GET', `/api/decisiones/${encodeURIComponent(a.dataset.id)}/verificar`);
      a.disabled = false;
      if (v.error) { res.textContent = v.error; return; }
      res.innerHTML = `<p class="${v.ok ? 'ok' : 'mal'}"><strong>${v.ok ? '✓ Decisión verificada' : '✗ La verificación falló'}</strong></p>
        <ul class="menor"><li>${v.chain.ok ? '✓' : '✗'} Registro encadenado: es la entrada ${e(v.chain.length)} de la cadena y ningún eslabón anterior fue alterado.</li>
        ${v.replay ? `<li>${v.replay.ok ? '✓' : '✗'} Replay: el motor, con los mismos hechos y el ruleset ${e(o.rulesetVersion)} (hash ${e(o.rulesetHash.slice(0, 12))}…), da la misma decisión${v.replay.why ? `: ${e(v.replay.why)}` : ''}.</li>` : ''}
        <li>Huella: <code>${e(v.hash.slice(0, 16))}…</code></li></ul><p class="menor">${e(v.note)}</p>`;
    }
  });
  const f = $('form.form-caso', b);
  if (!f) return;
  const canal = f.elements.channel, contacto = f.elements.contact;
  const ajustar = () => { const p = canal.value === 'presencial'; contacto.disabled = p; contacto.closest('form').querySelector(`label[for="${contacto.id}"]`).hidden = p; contacto.hidden = p; };
  canal.addEventListener('change', ajustar);
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('.cuadro__error', f);
    err.textContent = '';
    const body = { decisionId: f.dataset.decision, channel: canal.value, contact: contacto.value, consentRelato: f.elements.consent.checked, relato: f.elements.consent.checked ? caso.relato : undefined };
    const r = await api('POST', '/api/casos', body);
    if (r.error) { err.textContent = r.error; return; }
    f.outerHTML = `<div class="bloque bloque--fulfilled codigo-caso" tabindex="-1"><h3>Tu caso: <span class="codigo">${e(r.code)}</span></h3>
      <p>Guárdalo. Te contactamos por ${e(r.channel)} en máximo <strong>${e(r.etaHours)} horas</strong>. Puedes ver cómo va en <a href="#/caso/${e(r.code)}">Consultar mi caso</a>.</p>
      <p>Si prefieres, ve en persona: ${e(r.inPerson.text)}</p>${citas(r.inPerson.legalBasis)}</div>`;
    $('.codigo-caso', b)?.focus();
    anunciar(`Tu código de caso es ${r.code.split('').join(' ')}`);
  });
}
