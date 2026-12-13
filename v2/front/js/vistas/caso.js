import { $, e, icono } from '../util.js';
import { api } from '../api.js';

export const titulo = 'Consultar mi caso';
const ESTADOS = { PENDING_REVIEW: 'Recibido: en espera de una persona', IN_REVIEW: 'Una persona lo está revisando', RESOLVED: 'Resuelto', REFERRED: 'Remitido a atención presencial' };

export function montar(main, codigo) {
  main.innerHTML = `<div class="ancho ancho--lectura pagina charla">
    <h1 tabindex="-1">Consultar mi caso</h1>
    <form class="form-caso" id="buscar" novalidate>
      <label for="codigo">Código del caso</label>
      <input id="codigo" name="codigo" placeholder="PTA-XXXX-XX" autocomplete="off" maxlength="11" value="${e(codigo)}">
      <p class="cuadro__error" role="alert"></p>
      <button class="btn btn--azul" type="submit">Consultar</button>
    </form>
    <div id="estado" aria-live="polite"></div>
  </div>`;
  const f = $('#buscar');
  f.addEventListener('submit', (ev) => { ev.preventDefault(); consultar(f.elements.codigo.value.trim().toUpperCase()); });
  if (codigo) consultar(codigo);
}

async function consultar(code) {
  const out = $('#estado');
  const r = await api('GET', `/api/casos/${encodeURIComponent(code)}`);
  if (r.error) { $('#buscar .cuadro__error').textContent = r.error; out.innerHTML = ''; return; }
  $('#buscar .cuadro__error').textContent = '';
  const res = r.resolution;
  out.innerHTML = `<article class="resultado-v2">
    <p class="etiqueta">Caso ${e(r.code)}</p>
    <h2 class="autoridad">${e(ESTADOS[r.state])}</h2>
    ${!res ? `<p>Te contactamos por ${e(r.channel)} en máximo ${e(r.etaHours)} horas desde que abriste el caso.</p>` : `
      <p class="etiqueta">${res.type === 'referred' ? 'Te recomendamos' : 'Tu puerta'}</p><h3>${e(res.authority)}</h3><p>${e(res.explanation)}</p>
      ${res.note ? `<p><strong>Nota de quien revisó:</strong> ${e(res.note)}</p>` : ''}
      <ul class="citas">${res.legalBasis.map((c) => `<li><blockquote>«${e(c.quote)}»</blockquote><p class="menor">${e(c.norm)}${c.articleLabel ? `, ${e(c.articleLabel)}` : ''} · ${e(c.sourceId)}${c.url ? ` · <a href="${e(c.url)}" rel="noreferrer" target="_blank">texto oficial${icono('externo')}</a>` : ''}</p></li>`).join('')}</ul>
      <p class="menor">La revisión quedó en el registro encadenado (${e(res.reviewDecisionId)}).</p>`}
    <div class="bloque"><h3>Atención presencial</h3><p>${e(r.inPerson.text)}</p></div>
  </article>`;
}
