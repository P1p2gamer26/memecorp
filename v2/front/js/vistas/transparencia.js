import { $, $$, e, plural } from '../util.js';
import { sello, fichas } from '../citas.js';
import { api } from '../api.js';
import { HECHOS, nombreHecho, valorHecho } from '../etiquetas.js';

export const titulo = 'Cómo funciona';
export const descripcion = 'Cómo decide el prototipo: un modelo solo entiende los hechos, reglas escritas eligen la autoridad y cada paso cita la ley.';

const cond = (when) => Object.entries(when ?? {}).map(([k, v]) => `${k} = ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ') || 'cualquier caso (regla por defecto)';

// «arriendo · no pagan el arriendo · reclamas»: las condiciones de la regla dichas como las diría la persona.
const legible = (when) => {
  const partes = Object.entries(when ?? {}).map(([k, v]) => {
    if (v && typeof v === 'object' && 'ne' in v) return `${nombreHecho(k).toLowerCase()}: no ${valorHecho(k, v.ne)}`;
    if (v && typeof v === 'object') return Array.isArray(v.in ?? v) ? `${nombreHecho(k).toLowerCase()}: ${(v.in ?? v).map((x) => valorHecho(k, x)).join(' o ')}` : nombreHecho(k).toLowerCase();
    if (typeof v === 'boolean') return v ? nombreHecho(k).toLowerCase() : `no: ${nombreHecho(k).toLowerCase()}`;
    return HECHOS[k]?.[1] ? valorHecho(k, v) : `${nombreHecho(k).toLowerCase()}: ${valorHecho(k, v)}`;
  });
  return partes.length ? partes.join(' · ') : 'cualquier otro caso';
};

const regla = (r) => `<details class="regla" data-buscar="${e(`${r.id} ${r.authority ?? ''} ${r.explanation ?? ''} ${cond(r.when)} ${(r.steps ?? []).map((p) => p.text).join(' ')}`.toLowerCase())}"><summary>${e(r.explanation ?? legible(r.when))} <span class="menor"><code>${e(r.id)}</code></span></summary>
  <p class="menor">Si: ${e(cond(r.when))} · prioridad ${e(r.priority)}</p>${r.gap ? `<p>Vacío de fuente: ${e(r.gap)}</p>` : ''}${r.steps?.length ? `<ol class="menor">${r.steps.map((p) => `<li>${p.if ? `Si ${e(p.if)}: ` : ''}${e(p.text)}${sello(p.legalBasis, { id: true })}</li>`).join('')}</ol>` : ''}
  ${fichas(r.legalBasis, { id: true })}</details>`;

function grupos(rules) {
  const por = new Map();
  for (const r of rules) {
    const k = r.status === 'source_gap' ? 'Sin fuente verificada (va a revisión humana)' : r.authority ?? 'Otra';
    if (!por.has(k)) por.set(k, []);
    por.get(k).push(r);
  }
  return [...por].map(([a, l]) => `<section class="grupo-reglas"><h3>${e(a)} <span class="menor">(${l.length})</span></h3>${l.map(regla).join('')}</section>`).join('');
}

function filtrar(main) {
  const q = $('#filtro-reglas', main).value.trim().toLowerCase();
  let n = 0;
  $$('.regla', main).forEach((d) => { const ver = !q || d.dataset.buscar.includes(q); d.hidden = !ver; if (ver) n += 1; });
  $$('.grupo-reglas', main).forEach((g) => { g.hidden = !$$('.regla:not([hidden])', g).length; });
  const txt = q ? (n ? plural(n, 'regla coincide', 'reglas coinciden') : 'Ninguna regla coincide. Prueba con otra palabra.') : '';
  $('#filtro-cuenta', main).textContent = txt;
}

export async function montar(main) {
  main.innerHTML = '<div class="ancho pagina charla"><h1 tabindex="-1">Cómo funciona</h1><p>Cargando…</p></div>';
  const t = await api('GET', '/api/transparencia');
  if (t.error) { main.querySelector('p').textContent = t.error; return; }
  main.innerHTML = `<div class="ancho pagina charla transparencia">
    <h1 tabindex="-1">Cómo funciona</h1>
    <p class="entrada-v2">${e(t.principle)}</p>
    <ol class="flujo"><li><strong>Entender.</strong> Un modelo de lenguaje lee tu relato y extrae hechos (tema, si hay menores, si hay violencia…) con su nivel de confianza. Antes se borran teléfonos, correos y direcciones.</li>
      <li><strong>Preguntar.</strong> Si falta un dato, te preguntamos: primero de qué se trata y luego lo que decide la puerta. Máximo 5 preguntas, nunca la misma dos veces, y siempre puedes decir «No sé». Si al final no sabemos tu puerta, no adivinamos: una persona revisa tu caso.</li>
      <li><strong>Decidir.</strong> Reglas escritas como datos, en orden fijo (la violencia primero), eligen la autoridad. Mismos hechos y misma versión dan siempre la misma respuesta.</li>
      <li><strong>Citar.</strong> Cada regla y cada paso de la hoja de ruta citan una norma de una fuente oficial. Si la cita no aparece literal en el texto guardado, el sistema no arranca.</li>
      <li><strong>Registrar.</strong> Cada decisión queda en un registro encadenado por huellas (hash) que la aplicación no puede editar ni borrar. Cualquiera puede verificarla.</li></ol>

    <nav class="indice" aria-label="En esta página"><ul>
      <li><a href="#t-version">Versión vigente</a></li><li><a href="#t-reglas">Reglas</a></li><li><a href="#t-conc">Conciliación</a></li><li><a href="#t-gaps">Lo que no cubrimos</a></li><li><a href="#t-fuentes">Fuentes</a></li><li><a href="#t-lim">Limitaciones</a></li></ul></nav>

    <h2 id="t-version">Versión vigente de las reglas</h2>
    <p>Reglas <strong>${e(t.ruleset.version)}</strong>, aprobadas por ${e(t.ruleset.approvedBy)}. Máximo ${e(t.ruleset.maxQuestions)} ${t.ruleset.maxQuestions === 1 ? 'pregunta' : 'preguntas'} por conversación y respuesta humana en ${e(t.ruleset.reviewEtaHours)} h. Registro de decisiones: ${t.chain.ok ? '✓ íntegro' : '✗ no verificado'}, ${e(t.chain.length)} entradas.</p>
    <p class="menor">Huella <code>${e(t.ruleset.hash.slice(0, 16))}…</code> · umbral de confianza ${e(t.ruleset.confidenceThreshold)} (violencia ${e(t.ruleset.violenceThreshold)}). Las métricas del banco de pruebas están en el <a href="#/panel">Panel de confianza</a>.</p>

    <h2 id="t-reglas">Reglas</h2>
    <p>Cada regla dice a qué autoridad va un caso y por qué, con la cita de la norma. Están agrupadas por autoridad.</p>
    <div class="filtro"><label for="filtro-reglas">Buscar una regla</label><input id="filtro-reglas" type="search" placeholder="Por ejemplo: arriendo, alimentos, comisaría" autocomplete="off"><p class="menor" id="filtro-cuenta" aria-live="polite"></p></div>
    ${grupos(t.rules)}

    <h2 id="t-conc">Conciliación antes de demandar</h2>
    <p>Se exige en: ${t.conciliation.requiredFor.map((x) => `<code>${e(x)}</code>`).join(', ')}.</p>
    <ul>${t.conciliation.exceptions.map((x) => `<li>${e(x.text)} <span class="menor">(${x.legalBasis.map((c) => `${e(c.norm)} ${e(c.article ?? '')}`).join('; ')})</span></li>`).join('')}</ul>

    <h2 id="t-gaps">Lo que no cubrimos todavía</h2>
    <p>Esto no está en la lista de fuentes verificadas, así que no lo afirmamos: si tu caso lo necesita, va a revisión humana.</p>
    <ul>${t.sourceGaps.map((g) => `<li><strong>${e(g.gap)}</strong>. ${e(g.where)}: ${e(g.behavior)}</li>`).join('')}</ul>

    <h2 id="t-fuentes">Fuentes verificadas</h2>
    <details><summary>${e(plural(t.sources.length, 'fuente oficial', 'fuentes oficiales'))}, con fecha de consulta</summary>
    <ul class="fuentes-v2">${t.sources.map((s) => `<li><code>${e(s.sourceId)}</code> <a href="${e(s.url)}" rel="noreferrer" target="_blank">${e(s.title)}</a> <span class="menor">consultada ${e(s.consultedAt)}</span></li>`).join('')}</ul></details>
    <details><summary>Historial de versiones de las reglas</summary>
    <ul>${t.changelog.map((c) => `<li><strong>${e(c.version)}</strong> (${e(c.date)}) · propuso ${e(c.proposedBy)} · aprobó ${e(c.approvedBy)} · <code>${e(c.hash.slice(0, 12))}…</code><br>${e(c.summary)}</li>`).join('')}</ul></details>

    <h2 id="t-lim">Limitaciones</h2>
    <ul class="limites">${t.limitations.map((l) => `<li>${e(l)}</li>`).join('')}</ul>
  </div>`;
  let t0;
  $('#filtro-reglas', main).addEventListener('input', () => { clearTimeout(t0); t0 = setTimeout(() => filtrar(main), 150); });
}
