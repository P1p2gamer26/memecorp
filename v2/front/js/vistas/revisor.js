import { $, $$, e, anunciar } from '../util.js';
import { sello } from '../citas.js';
import { api } from '../api.js';
import { nombreHecho, valorHecho, ESTADO_CORTO, CANAL } from '../etiquetas.js';

export const titulo = 'Panel de revisión';
export const descripcion = 'Panel del equipo para revisar los casos que el motor no pudo decidir con seguridad.';
const MOTIVO = { LOW_CONFIDENCE: 'Confianza baja', MISSING_FACTS: 'Faltan hechos', SOURCE_GAP: 'Sin fuente verificada', NO_RULE: 'Sin regla', RULE_CONFLICT: 'Reglas en conflicto', PARALLEL_REVIEW: 'Revisión en paralelo (urgente)' };
const CAUSA = { EXTRACTION_ERROR: 'El modelo entendió mal el relato', MISSING_QUESTION: 'Faltó una pregunta', COVERAGE_GAP: 'Ninguna regla cubre el caso', OUT_OF_SCOPE: 'Fuera del alcance' };
let perfil, main;

const valor = (f) => (f && typeof f === 'object' && 'value' in f ? f : { value: f, confidence: 1 });

export async function montar(m, code) {
  main = m;
  perfil = sessionStorage.getItem('revisor') || '';
  const perfiles = await api('GET', '/api/revision/perfiles');
  main.innerHTML = `<div class="ancho pagina charla revisor">
    <h1 tabindex="-1">Panel de revisión</h1>
    <p class="aviso-panel">Prototipo sin autenticación: eliges un perfil sintético. Cada acceso queda registrado con el perfil. En producción: Autenticación Digital y control de acceso por roles.</p>
    <label for="perfil">Perfil</label>
    <select id="perfil"><option value="">Elige un perfil…</option>${(perfiles.error ? [] : perfiles).map((p) => `<option value="${e(p.id)}" ${p.id === perfil ? 'selected' : ''}>${e(p.name)} (${p.role === 'lawyer' ? 'abogado' : 'revisión'})</option>`).join('')}</select>
    <div class="revisor__cuerpo"><section id="cola" aria-label="Cola de casos"></section><section id="detalle" aria-label="Caso"></section></div>
    <section id="borradores" aria-label="Reglas propuestas"></section>
  </div>`;
  $('#perfil').addEventListener('change', (ev) => { perfil = ev.target.value; sessionStorage.setItem('revisor', perfil); cola(); borradores(); $('#detalle').innerHTML = ''; });
  if (perfil) { await cola(); await borradores(); if (code) abrir(code); }
}

async function cola() {
  const c = $('#cola');
  if (!perfil) { c.innerHTML = '<p>Elige un perfil para ver la cola.</p>'; return; }
  const q = await api('GET', '/api/revision/cola', null, perfil);
  if (q.error) { c.innerHTML = `<p>${e(q.error)}</p>`; return; }
  const fila = (x, abierto) => `<li><button type="button" class="caso-fila${x.urgent ? ' caso-fila--urgente' : ''}" data-code="${e(x.code)}"><strong>${e(x.code)}</strong>
    <span>${e(abierto ? MOTIVO[x.reason] ?? x.reason : CAUSA[x.uncertainty_cause] ?? x.state)}</span><span class="menor" title="${e(x.state)}">${e(ESTADO_CORTO[x.state] ?? x.state)}${x.urgent ? ' · urgente' : ''}</span></button></li>`;
  c.innerHTML = `<h2>Abiertos (${q.open.length})</h2>${q.open.length ? `<ul class="lista-casos">${q.open.map((x) => fila(x, true)).join('')}</ul>` : '<p>No hay casos pendientes.</p>'}
    ${q.closed.length ? `<h2>Cerrados recientes</h2><ul class="lista-casos">${q.closed.map((x) => fila(x, false)).join('')}</ul>` : ''}`;
  c.onclick = (ev) => { const b = ev.target.closest('[data-code]'); if (b) abrir(b.dataset.code); };
}

async function abrir(code) {
  const d = await api('GET', `/api/revision/casos/${encodeURIComponent(code)}`, null, perfil);
  const box = $('#detalle');
  if (d.error) { box.innerHTML = `<p>${e(d.error)}</p>`; return; }
  const abierto = ['PENDING_REVIEW', 'IN_REVIEW'].includes(d.state);
  box.innerHTML = `<div class="caso-cabeza"><h2>Caso ${e(d.code)} ${d.urgent ? '<span class="sello sello--rojo">Urgente</span>' : ''}</h2>
    ${d.state === 'PENDING_REVIEW' ? '<button type="button" class="btn btn--azul" data-a="tomar">Tomar el caso</button>' : ''}</div>
    <dl class="hechos caso-datos"><div><dt>Estado</dt><dd title="${e(d.state)}">${e(ESTADO_CORTO[d.state] ?? d.state)}</dd></div><div><dt>Motivo</dt><dd>${e(MOTIVO[d.reason] ?? d.reason)}</dd></div><div><dt>Canal</dt><dd>${e(CANAL[d.channel] ?? d.channel)}</dd></div><div><dt>Plazo</dt><dd>${e(d.etaHours)} h</dd></div>${d.assignedTo ? `<div><dt>Asignado a</dt><dd>${e(d.assignedTo)}</dd></div>` : ''}</dl>
    <h3>Relato</h3>${d.relato ? `<blockquote class="relato">${e(d.relato)}</blockquote><p class="menor">Con consentimiento. Se borra al resolver o el ${e(new Date(d.relatoExpiresAt).toLocaleString('es-CO'))}. Tu lectura quedó registrada.</p>` : `<p class="menor">${d.consentRelato ? 'El relato ya se borró.' : 'La persona no autorizó compartir el relato.'}</p>`}
    <h3>Hechos extraídos y confianza</h3>
    <table class="tabla"><thead><tr><th>Hecho</th><th>Valor</th><th>Confianza</th></tr></thead><tbody>${Object.entries(d.facts).map(([k, f]) => { const v = valor(f); return `<tr class="${d.lowConfidence.includes(k) ? 'baja' : ''}"><td title="${e(k)}">${e(nombreHecho(k))}</td><td>${e(valorHecho(k, v.value))}</td><td>${e(Number(v.confidence).toFixed(2))}</td></tr>`; }).join('') || '<tr><td colspan="3">Sin hechos</td></tr>'}</tbody></table>
    <p class="menor">Extractor: ${e(d.decision.extractorFallback ? 'palabras clave (respaldo)' : d.decision.model)} · ruleset ${e(d.decision.rulesetVersion)} · decisión ${e(d.decision.id)}</p>
    <h3>Reglas candidatas</h3><p>${d.candidates.map((c) => `<code>${e(c)}</code>`).join(' ') || '—'}${d.missing.length ? ` · faltan: ${d.missing.map((k) => e(nombreHecho(k))).join(', ')}` : ''}</p>
    ${abierto ? formResolver(d) : resuelto(d)}
    ${d.uncertaintyCause === 'COVERAGE_GAP' ? formProponer(d) : ''}
    ${d.drafts.length ? `<h3>Propuestas de este caso</h3>${d.drafts.map(borrador).join('')}` : ''}`;
  conectarDetalle(box, d);
  $('h2', box).setAttribute('tabindex', '-1');
  $('h2', box).focus();
}

const citasCortas = (l) => sello(l, { id: true });

function formResolver(d) {
  return `<form class="form-caso" id="resolver" novalidate>
    <h3>Resolver</h3>
    <label for="opcion">Autoridad (solo opciones con cita verificada)</label>
    <select id="opcion" name="optionId"><option value="">Elige…</option>${d.catalog.map((o) => `<option value="${e(o.optionId)}">${e(o.authority)}${o.ruleId ? ` — ${e(o.ruleId)}` : ''}</option>`).join('')}</select>
    <div id="vista-cita"></div>
    <label for="causa">Causa de la duda</label>
    <select id="causa" name="cause"><option value="">Elige…</option>${d.causes.map((c) => `<option value="${c}">${e(CAUSA[c] ?? c)}</option>`).join('')}</select>
    <label for="nota">Nota para la persona <span class="menor">(opcional, 300 caracteres; los datos de contacto se borran)</span></label>
    <textarea id="nota" name="note" maxlength="300" rows="2"></textarea>
    <p class="cuadro__error" role="alert"></p>
    <button type="submit" class="btn btn--azul">Registrar decisión</button>
  </form>`;
}

function resuelto(d) {
  const r = d.resolution;
  return r ? `<div class="bloque bloque--fulfilled"><h3>Resuelto: ${e(r.authority)}</h3><p>Causa: ${e(CAUSA[d.uncertaintyCause] ?? d.uncertaintyCause)}</p>${r.note ? `<p>Nota: ${e(r.note)}</p>` : ''}${citasCortas(r.legalBasis)}<p class="menor">Registro HUMAN_REVIEW ${e(r.reviewDecisionId)}</p></div>` : '';
}

function formProponer(d) {
  const facts = Object.entries(d.facts).map(([k, f]) => [k, valor(f).value]);
  return `<details class="proponer"><summary>Proponer una regla nueva para casos como este</summary><form class="form-caso" id="proponer" novalidate>
    <p class="menor">Solo para COVERAGE_GAP. La regla queda en borrador y la aprueba otra persona con rol de abogado. Debe citar una fuente de la lista verificada; si no hay, se guarda como SOURCE_GAP.</p>
    <fieldset><legend>Condiciones (hechos de este caso)</legend>${facts.map(([k, v]) => `<label class="check"><input type="checkbox" name="when" value="${e(k)}" data-v='${e(JSON.stringify(v))}' ${k === 'conflictType' || k === 'subtype' ? 'checked' : ''}> ${e(nombreHecho(k))}: ${e(valorHecho(k, v))}</label>`).join('') || '<p>Sin hechos.</p>'}</fieldset>
    <label for="p-id">Id de la regla</label><input id="p-id" name="id" placeholder="EJEMPLO_NUEVA_REGLA" maxlength="40">
    <label for="p-prio">Prioridad (1 a 97; mayor se evalúa antes)</label><input id="p-prio" name="priority" type="number" min="1" max="97" step="0.1" value="30">
    <label for="p-aut">Autoridad</label><input id="p-aut" name="authority" maxlength="100">
    <label for="p-exp">Explicación en lenguaje claro</label><textarea id="p-exp" name="explanation" maxlength="400" rows="2"></textarea>
    <label for="p-paso">Qué hacer</label><input id="p-paso" name="step" maxlength="300">
    <fieldset><legend>Fuente</legend>
      <label for="p-src">Fuente verificada</label><select id="p-src" name="sourceId"><option value="">Sin fuente (SOURCE_GAP)</option></select>
      <label for="p-art">Artículo</label><input id="p-art" name="article" maxlength="12">
      <label for="p-quote">Cita literal</label><textarea id="p-quote" name="quote" maxlength="600" rows="3"></textarea>
      <label for="p-gap">Si no hay fuente: qué falta</label><input id="p-gap" name="gap" maxlength="200">
    </fieldset>
    <p class="cuadro__error" role="alert"></p>
    <button type="submit" class="btn btn--azul">Validar y guardar borrador</button>
    <div id="validaciones" aria-live="polite"></div>
  </form></details>`;
}

const mark = (ok) => (ok ? '✓' : '✗');
function validaciones(v) {
  return `<ul class="validaciones">
    <li>${mark(v.schema.ok)} Esquema del ruleset${v.schema.errors.length ? `: ${v.schema.errors.map(e).join('; ')}` : ''}</li>
    <li>${mark(v.quotes.ok)} Cita literal${v.quotes.sourceGap ? ': sin fuente, queda como SOURCE_GAP' : `: ${v.quotes.checks.map((q) => (q.ok ? `${e(q.sourceId)} art. ${e(q.article ?? '-')} ✓` : e(q.reason))).join('; ')}`}</li>
    <li>${mark(v.overlap.ok)} Solapamiento${v.overlap.with.length ? `: ${v.overlap.with.map((o) => `${e(o.ruleId)} (${e(o.why)})`).join(', ')}` : ''}</li>
    <li>${mark(v.bench.ok)} Banco de pruebas${v.bench.cases ? `: ${v.bench.okBefore}/${v.bench.cases} → ${v.bench.okAfter}/${v.bench.cases}, ${v.bench.regressions.length} regresiones, ${v.bench.changed.length} casos cambian` : `: ${e(v.bench.skipped)}`}</li>
    ${v.originCase ? `<li>Caso de origen: ${e(v.originCase.before)} → ${e(v.originCase.after)}</li>` : ''}
    <li><strong>${v.allOk ? 'Lista para que un abogado distinto la apruebe' : 'No se puede aprobar todavía'}</strong></li></ul>`;
}

function borrador(dr) {
  const puede = dr.status === 'draft';
  return `<div class="bloque borrador"><p><code>${e(dr.rule.id)}</code> · ${e(dr.status)} · propuso ${e(dr.proposed_by)}${dr.decided_by ? ` · decidió ${e(dr.decided_by)}` : ''}</p>
    ${validaciones(dr.validations)}
    ${puede ? `<p><button type="button" class="btn btn--azul" data-draft="${e(dr.id)}" data-d="aprobar">Aprobar</button> <button type="button" class="btn btn--linea" data-draft="${e(dr.id)}" data-d="rechazar">Rechazar</button></p><p class="cuadro__error" role="alert"></p>` : ''}</div>`;
}

async function borradores() {
  const box = $('#borradores');
  if (!perfil) { box.innerHTML = ''; return; }
  const l = await api('GET', '/api/revision/borradores', null, perfil);
  box.innerHTML = l.error || !l.length ? '' : `<h2>Reglas propuestas</h2>${l.map(borrador).join('')}`;
  box.onclick = decidir;
}

async function decidir(ev) {
  const b = ev.target.closest('[data-draft]');
  if (!b) return;
  const r = await api('POST', `/api/revision/borradores/${b.dataset.draft}/${b.dataset.d}`, {}, perfil);
  const err = b.closest('.borrador').querySelector('.cuadro__error');
  if (r.error) { err.textContent = r.error; return; }
  anunciar(r.note);
  await borradores();
}

function conectarDetalle(box, d) {
  box.onclick = async (ev) => {
    if (ev.target.closest('[data-a="tomar"]')) { const r = await api('POST', `/api/revision/casos/${d.code}/tomar`, {}, perfil); if (r.error) { anunciar(r.error); box.querySelector('.caso-cabeza').insertAdjacentHTML('afterend', `<p class="cuadro__error" role="alert">${e(r.error)}</p>`); } else { await abrir(d.code); cola(); anunciar('Tomaste el caso'); } }
    if (ev.target.closest('[data-draft]')) await decidir(ev).then(() => abrir(d.code));
  };
  const fr = $('#resolver', box);
  if (fr) {
    fr.elements.optionId.addEventListener('change', () => { const o = d.catalog.find((x) => x.optionId === fr.elements.optionId.value); $('#vista-cita', fr).innerHTML = o ? `<p>${e(o.explanation)}</p>${citasCortas(o.legalBasis)}` : ''; });
    fr.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const r = await api('POST', `/api/revision/casos/${d.code}/resolver`, { optionId: fr.elements.optionId.value, cause: fr.elements.cause.value, note: fr.elements.note.value }, perfil);
      if (r.error) { $('.cuadro__error', fr).textContent = r.error; return; }
      anunciar(`Caso ${r.state === 'REFERRED' ? 'remitido' : 'resuelto'}. Se creó un caso de prueba anonimizado.`);
      await abrir(d.code); cola();
    });
  }
  const fp = $('#proponer', box);
  if (fp) {
    api('GET', '/api/revision/fuentes', null, perfil).then((l) => { if (!l.error) fp.elements.sourceId.insertAdjacentHTML('beforeend', l.map((s) => `<option value="${e(s.sourceId)}">${e(s.sourceId)} · ${e(s.title)}</option>`).join('')); });
    fp.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const el = fp.elements;
      const when = Object.fromEntries($$('input[name="when"]:checked', fp).map((c) => [c.value, JSON.parse(c.dataset.v)]));
      const body = { id: el.id.value, priority: Number(el.priority.value), when, authority: el.authority.value, explanation: el.explanation.value, step: el.step.value, gap: el.gap.value, legalBasis: el.sourceId.value ? [{ sourceId: el.sourceId.value, article: el.article.value, quote: el.quote.value }] : [] };
      const r = await api('POST', `/api/revision/casos/${d.code}/proponer`, body, perfil);
      if (r.error) { $('.cuadro__error', fp).textContent = r.error; return; }
      $('#validaciones', fp).innerHTML = validaciones(r.validations);
      borradores();
    });
  }
}
