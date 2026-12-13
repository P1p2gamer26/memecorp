import { e, $, fecha, hora, anunciar } from '../util.js';
import { api } from '../api.js';
import { flujo, camino } from './arbol.js';

export const titulo = 'Panel de confianza';
export const descripcion = 'Cifras de confianza del prototipo: citas verificadas, normas inventadas, casos en revisión y registro encadenado.';

const v = (x, suf = '') => (x == null ? '—' : `${e(x)}${suf}`);
// Estado de un KPI frente a su meta. «mayor»: sube es mejor; «menor»: baja es mejor.
const estado = (x, meta, modo = 'mayor') => (x == null ? 'sd' : (modo === 'mayor' ? x >= meta : x <= meta) ? 'ok' : 'atencion');
const MARCA = { ok: '✓ Cumple la meta', atencion: '! Por debajo de la meta', sd: 'Sin datos todavía', info: 'Informativo' };

const tarjeta = ({ titulo: t, valor, meta, est, como, fuente }) => `<article class="kpi kpi--${est}">
  <h3>${e(t)}</h3>
  <p class="kpi__valor">${valor}</p>
  <p class="kpi__estado">${e(MARCA[est])}${meta ? ` · meta ${e(meta)}` : ''}</p>
  <details><summary>Cómo se calcula</summary><p class="menor">${e(como)}</p><p class="menor">Fuente: ${e(fuente)}</p></details>
</article>`;

const lista = (obj) => Object.entries(obj ?? {}).map(([k, n]) => `<li><span>${e(k)}</span> <strong>${e(n)}</strong></li>`).join('') || '<li class="menor">Sin datos todavía</li>';
const REMISION = { LOW_CONFIDENCE: 'Confianza baja en lo entendido', MISSING_FACTS: 'Faltó un dato que decide la puerta', NO_RULE: 'Ninguna regla aplica (no se adivina)', 'sin dato': 'Sin dato' };
const CAUSA = { EXTRACTION_ERROR: 'Error al entender el relato', MISSING_QUESTION: 'Faltó una pregunta', COVERAGE_GAP: 'Regla por crear (vacío de cobertura)', OUT_OF_SCOPE: 'Fuera del alcance' };
const mapear = (obj, dic) => Object.fromEntries(Object.entries(obj ?? {}).map(([k, n]) => [dic[k] ?? k, n]));

function banco(b) {
  const m = b.current;
  if (!m.length) return '<p class="menor">No hay mediciones del banco para la versión vigente. Corre <code>npm run bench</code>.</p>';
  return `<div class="tabla-scroll"><table class="tabla"><caption class="sr">Resultados del banco de pruebas de la versión vigente</caption><thead><tr><th>Modo</th><th>Casos</th><th>Aciertos</th><th>A revisión humana</th><th>Normas inventadas</th><th>Tiempo medio</th><th>p95</th></tr></thead><tbody>
    ${m.map((x) => `<tr><td>${e(x.mode === 'facts' ? 'Reglas con hechos dados' : 'Relato → modelo → reglas')}<br><span class="menor">${e(x.extractor)}</span></td><td>${e(x.cases)}</td><td><strong>${e(x.accuracy)} %</strong></td><td>${e(x.humanReview)} %</td><td><strong>${e(x.inventedNorms)}</strong></td><td>${e(x.avgMs)} ms</td><td>${e(x.p95Ms)} ms</td></tr>`).join('')}
  </tbody></table></div>
  <details><summary>Por tipo de caso</summary><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Tipo</th><th>Aciertos</th></tr></thead><tbody>
    ${Object.entries((m.find((x) => x.mode === 'e2e') ?? m[0]).byKind ?? {}).map(([k, x]) => `<tr><td>${e(k)}</td><td>${e(x)}</td></tr>`).join('')}
  </tbody></table></div></details>`;
}

export async function montar(main) {
  main.innerHTML = '<div class="ancho pagina charla"><h1 tabindex="-1">Panel de confianza</h1><p>Cargando…</p></div>';
  const [k, rec, tree] = await Promise.all([api('GET', '/api/panel'), api('GET', '/api/panel/recientes'), api('GET', '/api/panel/flujo')]);
  if (k.error) { main.querySelector('p').textContent = k.error; return; }
  const d = k.db, dec = d.available ? d.decisions : null;
  const bAll = k.bench.current;
  const e2eAll = bAll.filter((x) => x.mode === 'e2e'), e2e = e2eAll.find((x) => !/palabras clave/i.test(x.extractor)) ?? e2eAll[0], facts = bAll.find((x) => x.mode === 'facts');
  const invented = Math.max(...bAll.map((x) => Number(x.inventedNorms ?? 0)), 0);
  const p95 = e2e?.p95Ms;

  const kpis = [
    { titulo: 'Acierto con relatos reales', valor: v(e2e?.accuracy, ' %'), meta: '≥ 90 %', est: estado(e2e?.accuracy, 90), como: `Casos del banco que terminan en la puerta esperada, pasando por el extractor (${e2e?.extractor ?? 'sin medición'}) y las reglas.`, fuente: 'bench/results (npm run bench:claude)' },
    { titulo: 'Normas inventadas', valor: String(invented), meta: '0', est: bAll.length ? estado(invented, 0, 'menor') : 'sd', como: 'Citas de una respuesta que no existen en la lista de fuentes verificadas. Se mide en cada caso del banco.', fuente: 'bench/run.mjs' },
    { titulo: 'Respuestas con cita oficial', valor: d.available ? v(dec.pctAnswersWithCitation, ' %') : '—', meta: '100 %', est: d.available ? estado(dec.pctAnswersWithCitation, 100) : 'sd', como: 'De las decisiones entregadas como respuesta, las que registran al menos una cita textual de fuente oficial.', fuente: 'Registro de decisiones (decision_log)' },
    { titulo: 'Decisiones reproducibles', valor: d.available ? v(d.replay.pct, ' %') : '—', meta: '100 %', est: d.available ? estado(d.replay.pct, 100) : 'sd', como: `Se vuelve a ejecutar el motor con los hechos registrados de las últimas ${d.available ? d.replay.sample : 0} decisiones y se compara la huella del resultado.`, fuente: 'audit/replay.mjs' },
    { titulo: 'Registro íntegro', valor: k.chain.ok ? '✓' : '✗', meta: '', est: k.chain.ok ? 'ok' : 'atencion', como: 'Se recalcula cada huella (hash) de la cadena desde la primera entrada. Si alguien altera una, se rompe.', fuente: 'audit/log.mjs · verifyChain()' },
    { titulo: 'Remitidas a una persona', valor: d.available ? v(dec.pctReferred, ' %') : '—', meta: '', est: 'info', como: 'Decisiones donde el sistema dijo «no sé» en lugar de adivinar. Un porcentaje bajo no es mejor por sí solo: lo importante es que remite cuando no hay regla.', fuente: 'Registro de decisiones' },
    { titulo: 'Preguntas por caso', valor: d.available ? v(dec.avgQuestions) : '—', meta: '≤ 5', est: d.available ? estado(dec.maxQuestions, 5, 'menor') : 'sd', como: 'Promedio de preguntas hechas hasta decidir. El máximo permitido es 5 en toda la conversación.', fuente: 'Registro de decisiones' },
    { titulo: 'Rapidez (p95)', valor: v(p95 != null ? Math.round(p95 / 100) / 10 : null, ' s'), meta: '< 120 s', est: estado(p95, 120000, 'menor'), como: 'El 95 % de los casos del banco se resuelve en este tiempo, de extremo a extremo, frente a la meta del reto de 2 minutos (sin contar el tiempo de la persona en responder).', fuente: 'bench/results' },
  ];

  const rs = k.ruleset;
  main.innerHTML = `<div class="ancho pagina charla panel">
    <h1 tabindex="-1">Panel de confianza</h1>
    <p class="entrada-v2">Aquí no te pedimos que confíes: cada cifra se puede comprobar. Solo mostramos totales; nunca relatos, contactos ni datos de personas.</p>
    <p class="menor">Actualizado ${e(fecha(k.generatedAt))}, ${e(hora(k.generatedAt))} · reglas ${e(rs.version)} · huella <code>${e(rs.hash.slice(0, 16))}…</code></p>
    ${d.available && dec.lowVolume ? '<p class="aviso-panel" role="note">Hay pocas decisiones reales registradas, así que los porcentajes de uso todavía no son representativos. Las cifras del banco de pruebas sí lo son.</p>' : ''}
    ${d.available ? '' : `<p class="aviso-panel" role="alert">${e(d.why)}</p>`}

    <nav class="indice" aria-label="En esta página"><ul>
      <li><a href="#h-kpi">Indicadores</a></li><li><a href="#h-ver">Verifícalo</a></li><li><a href="#h-ban">Banco de pruebas</a></li><li><a href="#h-tra">Trazabilidad</a></li>
      ${d.available ? '<li><a href="#h-hon">Honestidad</a></li><li><a href="#h-rev">Revisión humana</a></li><li><a href="#h-pri">Privacidad</a></li>' : ''}<li><a href="#h-lim">Límites</a></li></ul></nav>

    <section aria-labelledby="h-kpi"><h2 id="h-kpi">Indicadores clave</h2><div class="kpis">${kpis.map(tarjeta).join('')}</div></section>

    <section aria-labelledby="h-ver"><h2 id="h-ver" tabindex="-1">Verifícalo tú</h2>
      <p>El registro de decisiones solo permite agregar: la aplicación no puede editar ni borrar. Elige una decisión reciente y comprueba que su huella encaja en la cadena y que el motor da hoy la misma respuesta, o mira qué reglas revisó hasta decidir.</p>
      ${rec.error || !rec.length ? '<p class="menor">Aún no hay decisiones recientes para verificar. Haz una consulta en «Orientarme» y vuelve.</p>' : `<div class="verif">
        <label for="dec">Decisión reciente</label>
        <select id="dec">${rec.map((r) => `<option value="${e(r.id)}">${e(fecha(r.createdAt))}, ${e(hora(r.createdAt))} · ${e(r.hash)}</option>`).join('')}</select>
        <button type="button" class="btn btn--azul" id="verificar">Verificar</button> <button type="button" class="btn btn--linea" id="ver-camino">Ver su camino</button></div>
        <div id="verif-res" role="status" aria-live="polite" class="menor"></div>
        <h3 id="h-camino" tabindex="-1" hidden>Camino de esta decisión</h3><div id="camino-host" aria-live="polite"></div>`}
      ${tree.error ? '' : `<details class="flujo-plegable" open><summary>Cómo llega cualquier consulta a una respuesta</summary><p class="menor">Los umbrales salen de las reglas vigentes.</p>${flujo(tree.config)}</details>`}
    </section>

    <section aria-labelledby="h-ban"><h2 id="h-ban">Confiabilidad: banco de pruebas</h2>
      <p>Casos que el equipo no puede «ablandar»: se corren de nuevo cada vez que cambia una regla.</p>
      ${banco(k.bench)}
      <details><summary>Historial por versión de reglas</summary><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Versión</th><th>Modo</th><th>Casos</th><th>Aciertos</th><th>Normas inventadas</th></tr></thead><tbody>
        ${k.bench.history.map((h) => `<tr><td>${e(h.version)}</td><td>${e(h.mode)}</td><td>${e(h.cases)}</td><td>${e(h.accuracy)} %</td><td>${e(h.inventedNorms)}</td></tr>`).join('')}</tbody></table></div></details>
      <p class="menor">Los casos que escribimos mientras ajustábamos las reglas no prueban que funcione con casos nuevos; por eso el banco separa los conjuntos y lo decimos.</p>
    </section>

    <section aria-labelledby="h-tra"><h2 id="h-tra">Trazabilidad: de dónde sale cada respuesta</h2>
      <ul class="cifras"><li><strong>${e(rs.activeRules)}</strong> reglas activas</li><li><strong>${e(rs.citations)}</strong> citas textuales, todas verificadas contra su fuente</li><li><strong>${e(rs.sources)}</strong> fuentes oficiales con URL y fecha</li><li><strong>${e(k.chain.length)}</strong> entradas en el registro</li><li><strong>${e(rs.sourceGapRules)}</strong> regla(s) marcada(s) SOURCE_GAP: lo que no afirmamos</li></ul>
      <p class="menor">Si una cita no aparece literal en el texto oficial guardado, el sistema no arranca. Reglas aprobadas por ${e(rs.approvedBy)}. <a href="#/transparencia">Ver reglas, citas y fuentes</a></p>
      <details><summary>Versiones de las reglas</summary><ul>${rs.versions.map((x) => `<li><strong>${e(x.version)}</strong> (${e(x.date)}) · propuso ${e(x.proposedBy)} · aprobó ${e(x.approvedBy)} · <code>${e(x.hash)}…</code><br><span class="menor">${e(x.summary)}</span></li>`).join('')}</ul></details>
    </section>

    ${d.available ? `<section aria-labelledby="h-hon"><h2 id="h-hon">Honestidad: sabe cuándo no sabe</h2>
      <div class="dos">
        <div><h3>Decisiones entregadas</h3><ul class="par">${lista({ 'Con respuesta': dec.answered, 'Remitidas a una persona': dec.referredToHuman, 'Urgentes (%)': dec.pctUrgent, 'Sin preguntas (%)': dec.pctNoQuestions })}</ul></div>
        <div><h3>Por qué se remite</h3><ul class="par">${lista(mapear(dec.byReviewReason, REMISION))}</ul></div>
        <div><h3>Rutas más frecuentes</h3><ul class="par">${lista(dec.topRules)}</ul></div>
        <div><h3>Cómo se entendió el relato</h3><ul class="par">${lista({ 'Por palabras clave (respaldo) %': dec.pctKeywordFallback, 'Intentos de inyección detectados': dec.injectionAttempts, ...Object.fromEntries(Object.entries(dec.byModel).map(([m, n]) => [`Modelo: ${m}`, n])) })}</ul></div>
      </div></section>

    <section aria-labelledby="h-rev"><h2 id="h-rev">Revisión humana</h2>
      <div class="dos">
        <div><h3>Casos</h3><ul class="par">${lista({ 'Total': d.humanReview.cases, ...mapear(d.humanReview.byState, { PENDING_REVIEW: 'Pendientes', IN_REVIEW: 'En revisión', RESOLVED: 'Resueltos', REFERRED: 'Remitidos' }), 'Cerrados dentro del plazo (%)': d.humanReview.pctWithinEta, 'Horas promedio para cerrar': d.humanReview.avgHoursToClose })}</ul></div>
        <div><h3>Qué aprendimos de ellos</h3><ul class="par">${lista({ ...mapear(d.humanReview.causes, CAUSA), 'Reglas propuestas (borradores)': Object.values(d.improvement.drafts).reduce((s, x) => (typeof x === 'number' ? s + x : s), 0) || 0, 'Casos que pasaron al banco de pruebas': d.improvement.benchCasesFromReview })}</ul></div>
      </div></section>

    <section aria-labelledby="h-pri"><h2 id="h-pri">Privacidad y seguridad</h2>
      <ul class="cifras"><li><strong>${e(d.privacy.expiredNarrativesStillStored)}</strong> relatos vencidos que sigan guardados (debe ser 0)</li><li>Relato guardado solo con consentimiento, cifrado y borrado a las 72 h o al resolver</li><li>Cada acceso de un revisor queda en un registro aparte${Object.keys(d.privacy.reviewerAccessByAction).length ? `: ${Object.entries(d.privacy.reviewerAccessByAction).map(([a, n]) => `${e(a)} ${e(n)}`).join(', ')}` : ''}</li><li>Quien propone una regla no puede aprobarla (lo exige la base de datos)</li></ul>
    </section>` : ''}

    <section aria-labelledby="h-lim"><h2 id="h-lim">Lo que este panel no dice</h2>
      <ul class="limites"><li>No mide si la persona quedó satisfecha: hoy no lo preguntamos ni lo guardamos.</li><li>Los porcentajes de uso con pocas decisiones no son concluyentes; los conteos menores de 5 se publican como «&lt;5».</li><li>El replay reproduce el motor de reglas, no la lectura del relato por el modelo, que no es determinista.</li><li>Las reglas están aprobadas por el equipo; falta la revisión de un abogado.</li></ul>
    </section>
  </div>`;

  const bc = $('#ver-camino', main);
  if (bc) bc.addEventListener('click', async () => {
    const host = $('#camino-host', main);
    if (!host) return;
    $('#h-camino', main).hidden = false;
    host.innerHTML = '<p class="menor">Calculando el camino…</p>';
    const p = await api('GET', `/api/decisiones/${encodeURIComponent($('#dec', main).value)}/camino`);
    host.innerHTML = p.error ? `<p class="aviso-panel" role="alert">${e(p.error)}</p>` : camino(p);
    $('#h-camino', main).focus();
  });
  const btn = $('#verificar', main);
  if (btn) btn.addEventListener('click', async () => {
    const out = $('#verif-res', main), id = $('#dec', main).value;
    out.textContent = 'Verificando…';
    const r = await api('GET', `/api/decisiones/${encodeURIComponent(id)}/verificar`);
    const txt = r.error ? `✗ ${r.error}` : `${r.chain.ok ? '✓' : '✗'} Cadena íntegra hasta esta decisión (posición ${r.position}). ${r.replay ? `${r.replay.ok ? '✓' : '✗'} Replay: ${r.replay.ok ? 'el motor da hoy la misma decisión con los mismos hechos.' : r.replay.why}` : ''} Huella: ${r.hash.slice(0, 16)}…`;
    out.textContent = txt; anunciar(txt);
  });
}
