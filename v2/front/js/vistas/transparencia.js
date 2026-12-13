import { e, icono } from '../util.js';
import { api } from '../api.js';

export const titulo = 'Cómo funciona';

const cond = (when) => Object.entries(when ?? {}).map(([k, v]) => `${k} = ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ') || 'cualquier caso (regla por defecto)';

export async function montar(main) {
  main.innerHTML = '<div class="ancho pagina charla"><h1 tabindex="-1">Cómo funciona</h1><p>Cargando…</p></div>';
  const t = await api('GET', '/api/transparencia');
  if (t.error) { main.querySelector('p').textContent = t.error; return; }
  const m = t.metrics;
  main.innerHTML = `<div class="ancho pagina charla transparencia">
    <h1 tabindex="-1">Cómo funciona</h1>
    <p class="entrada-v2">${e(t.principle)}</p>
    <ol class="flujo"><li><strong>Entender.</strong> Un modelo de lenguaje lee tu relato y extrae hechos (tema, si hay menores, si hay violencia…) con su nivel de confianza. Antes se borran teléfonos, correos y direcciones.</li>
      <li><strong>Preguntar.</strong> Si falta un dato, te preguntamos: primero de qué se trata y luego lo que decide la puerta. Máximo 5 preguntas, nunca la misma dos veces, y siempre puedes decir «No sé». Si al final no sabemos tu puerta, no adivinamos: una persona revisa tu caso.</li>
      <li><strong>Decidir.</strong> Reglas escritas como datos, en orden fijo (la violencia primero), eligen la autoridad. Mismos hechos y misma versión dan siempre la misma respuesta.</li>
      <li><strong>Citar.</strong> Cada regla y cada paso de la hoja de ruta citan una norma de una fuente oficial. Si la cita no aparece literal en el texto guardado, el sistema no arranca.</li>
      <li><strong>Registrar.</strong> Cada decisión queda en un registro encadenado por huellas (hash) que la aplicación no puede editar ni borrar. Cualquiera puede verificarla.</li></ol>

    <h2>Versión vigente de las reglas</h2>
    <p>Ruleset <strong>${e(t.ruleset.version)}</strong> · huella <code>${e(t.ruleset.hash.slice(0, 16))}…</code> · aprobado por ${e(t.ruleset.approvedBy)} · umbral de confianza ${e(t.ruleset.confidenceThreshold)} (violencia ${e(t.ruleset.violenceThreshold)}) · máximo ${e(t.ruleset.maxQuestions)} ${t.ruleset.maxQuestions === 1 ? 'pregunta' : 'preguntas'} · respuesta humana en ${e(t.ruleset.reviewEtaHours)} h.</p>
    <p>Registro de decisiones: ${t.chain.ok ? '✓ íntegro' : '✗ no verificado'}, ${e(t.chain.length)} entradas.</p>

    <h2>Métricas del banco de pruebas</h2>
    <div class="tabla-scroll"><table class="tabla"><thead><tr><th>Modo</th><th>Casos</th><th>Aciertos</th><th>Revisión humana</th><th>Con preguntas</th><th>Normas inventadas</th><th>Tiempo medio</th><th>Por conjunto</th></tr></thead><tbody>
      ${m.map((x) => `<tr><td>${e(x.mode)} · ${e(x.extractor)}</td><td>${e(x.cases)}</td><td>${e(x.accuracy)} %</td><td>${e(x.humanReview)} %</td><td>${e(x.askedQuestion)} %</td><td><strong>${e(x.inventedNorms)}</strong></td><td>${e(x.avgMs)} ms</td><td class="menor">${Object.entries(x.bySplit).map(([k, v]) => `${e(k)} ${e(v)}`).join(' · ')}</td></tr>`).join('')}
    </tbody></table></div>

    <h2>Reglas</h2>
    ${t.rules.map((r) => `<details class="regla"><summary><code>${e(r.id)}</code> · prioridad ${e(r.priority)} · ${e(r.status === 'source_gap' ? 'SOURCE_GAP' : r.authority)}</summary>
      <p class="menor">Si: ${e(cond(r.when))}</p>${r.explanation ? `<p>${e(r.explanation)}</p>` : ''}${r.gap ? `<p>Vacío de fuente: ${e(r.gap)}</p>` : ''}${r.steps?.length ? `<ol class="menor">${r.steps.map((p) => `<li>${p.if ? `Si ${e(p.if)}: ` : ''}${e(p.text)} <span class="fuente-id">(${p.legalBasis.map((c) => `${e(c.norm)} ${e(c.article ?? '')}`).join('; ')})</span></li>`).join('')}</ol>` : ''}
      <ul class="citas">${r.legalBasis.map((c) => `<li><blockquote>«${e(c.quote)}»</blockquote><p class="menor">${e(c.norm)}${c.article ? `, ${e(c.article)}` : ''} · ${e(c.sourceId)} · <a href="${e(c.url)}" rel="noreferrer" target="_blank">texto oficial${icono('externo')}</a></p></li>`).join('')}</ul></details>`).join('')}

    <h2>Conciliación antes de demandar</h2>
    <p>Se exige en: ${t.conciliation.requiredFor.map((x) => `<code>${e(x)}</code>`).join(', ')}.</p>
    <ul>${t.conciliation.exceptions.map((x) => `<li>${e(x.text)} <span class="menor">(${x.legalBasis.map((c) => `${e(c.norm)} ${e(c.article ?? '')}`).join('; ')})</span></li>`).join('')}</ul>

    <h2>Lo que no cubrimos todavía (SOURCE_GAP)</h2>
    <p>Esto no está en la lista de fuentes verificadas, así que no lo afirmamos: si tu caso lo necesita, va a revisión humana.</p>
    <ul>${t.sourceGaps.map((g) => `<li><strong>${e(g.gap)}</strong> — ${e(g.where)}: ${e(g.behavior)}</li>`).join('')}</ul>

    <h2>Fuentes verificadas</h2>
    <ul class="fuentes-v2">${t.sources.map((s) => `<li><code>${e(s.sourceId)}</code> <a href="${e(s.url)}" rel="noreferrer" target="_blank">${e(s.title)}</a> <span class="menor">consultada ${e(s.consultedAt)}</span></li>`).join('')}</ul>

    <h2>Historial de versiones</h2>
    <ul>${t.changelog.map((c) => `<li><strong>${e(c.version)}</strong> (${e(c.date)}) · propuso ${e(c.proposedBy)} · aprobó ${e(c.approvedBy)} · <code>${e(c.hash.slice(0, 12))}…</code><br>${e(c.summary)}</li>`).join('')}</ul>

    <h2>Limitaciones</h2>
    <ul class="limites">${t.limitations.map((l) => `<li>${e(l)}</li>`).join('')}</ul>
  </div>`;
}
