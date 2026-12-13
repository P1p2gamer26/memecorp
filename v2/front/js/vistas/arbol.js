// Flujo y camino de una decisión. HTML y CSS propios: la política de seguridad no permite scripts de terceros.
import { e } from '../util.js';

const ESTADO = { match: ['coincide', 'Coincide: decide aquí'], missing: ['falta', 'Podría aplicar, pero falta un dato'], no_match: ['no', 'No aplica'] };
const MOTIVO = { LOW_CONFIDENCE: 'la confianza al leer el relato era baja', MISSING_FACTS: 'faltaba un dato que decide la puerta', NO_RULE: 'ninguna regla aplica y el sistema no adivina' };
const SALIDA = { ANSWER: 'Respuesta con la autoridad, la ruta y la cita de la ley', ASK: 'Una pregunta más a la persona', HUMAN_REVIEW: 'Se conecta con una persona que revisa el caso' };

export const flujo = (c) => `<ol class="flujo-v" aria-label="Flujo de una consulta">
  <li><strong>La persona cuenta su problema.</strong><span>El texto se limpia: se borran teléfonos, correos y direcciones.</span></li>
  <li><strong>El modelo extrae hechos, no decide.</strong><span>Tema, rol, si hay violencia o menores, monto… cada uno con su confianza.</span></li>
  <li class="flujo-v__decide"><strong>¿La confianza llega al umbral?</strong><span>Hecho con confianza menor a ${e(c.confidenceThreshold)} (violencia: ${e(c.violenceThreshold)}) cuenta como desconocido.</span></li>
  <li><strong>Las reglas se revisan por prioridad.</strong><span>De mayor a menor; gana la primera que cumple todas sus condiciones. La violencia siempre se mira primero.</span></li>
  <li class="flujo-v__decide"><strong>¿Falta un dato que decide la puerta?</strong><span>Sí → una pregunta (primero ${e(c.classification.join(', '))}); máximo ${e(c.maxQuestions)} en toda la conversación, nunca la misma dos veces.</span></li>
  <li class="flujo-v__fin flujo-v__fin--ok"><strong>Hay regla y datos completos</strong><span>Respuesta: autoridad, hoja de ruta y la cita textual de la ley en cada paso.</span></li>
  <li class="flujo-v__fin flujo-v__fin--persona"><strong>Sin regla, o ya no se puede preguntar más</strong><span>No se adivina: se conecta con una persona (respuesta humana en ${e(c.reviewEtaHours)} h).</span></li>
</ol>`;

// Agrupa las reglas que no aplicaron en bloques para que el camino se lea de un vistazo.
function pasos(steps) {
  const out = [];
  let run = [];
  const flush = () => { if (run.length) { out.push(`<li class="paso paso--no"><details><summary>${run.length} ${run.length === 1 ? 'regla no aplica' : 'reglas no aplican'}</summary><p class="menor">${run.map((s) => `<code>${e(s.ruleId)}</code>`).join(' · ')}</p></details></li>`); run = []; } };
  for (const s of steps) {
    if (s.status === 'no_match') { run.push(s); continue; }
    flush();
    const [cls, txt] = ESTADO[s.status];
    out.push(`<li class="paso paso--${cls}"><code>${e(s.ruleId)}</code> <span class="menor">prioridad ${e(s.priority)}</span><strong>${e(txt)}</strong>${s.missing.length ? `<span class="menor">Faltó: ${s.missing.map(e).join(', ')}</span>` : ''}${s.status === 'match' && s.authority ? `<span>→ ${e(s.authority)}</span>` : ''}</li>`);
  }
  flush();
  return out.join('');
}

export function camino(p) {
  if (!p.supported) return `<p class="aviso-panel" role="note">${e(p.why)}</p>`;
  const sal = p.outcome === 'HUMAN_REVIEW' ? `${SALIDA.HUMAN_REVIEW}: ${MOTIVO[p.reviewReason] ?? 'revisión necesaria'}.` : p.outcome === 'ASK' ? `${SALIDA.ASK}: ${p.nextQuestion?.label ?? ''}.` : `${SALIDA.ANSWER}${p.authority ? `: ${p.authority}` : ''}.`;
  return `<div class="camino">
    <div class="camino__caja"><h4>1. Lo que se entendió del relato</h4>
      <ul class="chips">${p.facts.map((f) => `<li class="chip ${f.usable ? '' : 'chip--bajo'}" title="confianza ${e(f.confidence)}">${e(f.label)}${f.usable ? `: <strong>${e(f.value)}</strong>` : ' <em>(confianza baja: se ignora)</em>'}${f.askedToPerson ? ' · se lo preguntamos' : ''}</li>`).join('') || '<li class="menor">No se extrajo ningún hecho.</li>'}</ul>
      <p class="menor">Umbral de confianza ${e(p.thresholds.confidence)} (violencia ${e(p.thresholds.violence)}). Preguntas hechas: ${p.questionsAsked.length ? p.questionsAsked.map(e).join(', ') : 'ninguna'} (máximo ${e(p.maxQuestions)}). Los montos y el municipio no se muestran.</p></div>
    <div class="camino__caja"><h4>2. Reglas revisadas, de mayor a menor prioridad</h4><ol class="pasos">${pasos(p.steps)}</ol></div>
    <div class="camino__caja camino__caja--sal camino__caja--${p.outcome.toLowerCase()}"><h4>3. Resultado</h4><p><strong>${e(sal)}</strong></p>${p.ruleId ? `<p class="menor">Regla: <code>${e(p.ruleId)}</code></p>` : ''}${p.urgent ? '<p class="menor">Marcado como urgente.</p>' : ''}</div>
  </div>`;
}
