import { $, e } from '../util.js';
import { sello } from '../citas.js';
import { api } from '../api.js';
import { ESTADOS, CANAL } from '../etiquetas.js';

export const titulo = 'Consultar mi caso';
export const descripcion = 'Consulta con tu código en qué va el caso que abriste y qué respondió la persona que lo revisó.';

// Normaliza lo que escribe la persona al formato PTA-XXXX-XX (mayúsculas, sin espacios, guiones en su sitio).
const normalizar = (v) => {
  const b = v.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^PTA/, '').slice(0, 6);
  return b ? `PTA-${b.slice(0, 4)}${b.length > 4 ? `-${b.slice(4)}` : ''}` : v.toUpperCase().trim();
};

export function montar(main, codigo) {
  main.innerHTML = `<div class="ancho ancho--lectura pagina charla">
    <h1 tabindex="-1">Consultar mi caso</h1>
    <form class="form-caso" id="buscar" novalidate>
      <label for="codigo">Código del caso</label>
      <input id="codigo" name="codigo" placeholder="PTA-XXXX-XX" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" value="${e(codigo)}" aria-describedby="codigo-ayuda codigo-error">
      <p class="menor" id="codigo-ayuda">Es el código que te dimos al abrir el caso. Empieza por PTA.</p>
      <p class="cuadro__error" id="codigo-error" role="alert"></p>
      <button class="btn btn--azul" type="submit">Consultar</button>
    </form>
    <div id="estado" aria-live="polite"></div>
    <p class="menor sin-codigo">¿No tienes código? Se entrega cuando una persona necesita revisar tu caso. Puedes <a href="#/puerta">contar tu caso</a> para empezar.</p>
  </div>`;
  const f = $('#buscar'), campo = f.elements.codigo;
  campo.addEventListener('input', () => { const n = normalizar(campo.value); if (n !== campo.value && campo.value.length > 3) campo.value = n; });
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const code = normalizar(campo.value.trim());
    const err = $('#codigo-error');
    if (!/^PTA-[A-Z0-9]{4}-[A-Z0-9]{2}$/.test(code)) { err.textContent = 'El código tiene esta forma: PTA, cuatro letras o números y dos más. Por ejemplo: PTA-AB12-CD.'; campo.setAttribute('aria-invalid', 'true'); campo.focus(); return; }
    campo.removeAttribute('aria-invalid');
    campo.value = code;
    consultar(code);
  });
  if (codigo) consultar(normalizar(codigo));
}

// Recibido → en revisión → resuelto (o remitido). El paso actual se marca y se anuncia.
function linea(estado) {
  const fin = estado === 'REFERRED' ? 'REFERRED' : 'RESOLVED';
  const orden = ['PENDING_REVIEW', 'IN_REVIEW', fin];
  const nombre = { PENDING_REVIEW: 'Recibido', IN_REVIEW: 'En revisión', RESOLVED: 'Resuelto', REFERRED: 'Remitido' };
  const i = orden.indexOf(estado);
  return `<ol class="linea-caso" aria-label="Estado del caso">${orden.map((k, j) => `<li class="${j < i ? 'hecho' : j === i ? 'actual' : ''}"${j === i ? ' aria-current="step"' : ''}>${nombre[k]}</li>`).join('')}</ol>`;
}

async function consultar(code) {
  const out = $('#estado'), err = $('#codigo-error');
  out.innerHTML = '<p class="menor">Buscando tu caso…</p>';
  const r = await api('GET', `/api/casos/${encodeURIComponent(code)}`);
  if (r.error) { err.textContent = r.status === 404 ? `No encontramos el caso ${code}. Revisa que el código esté completo.` : r.error; out.innerHTML = ''; return; }
  err.textContent = '';
  const res = r.resolution;
  out.innerHTML = `<article class="resultado-v2">
    <div class="cabeza-caso"><p class="etiqueta">Caso ${e(r.code)}</p>
    <h2 class="autoridad">${e(ESTADOS[r.state] ?? r.state)}</h2></div>
    ${linea(r.state)}
    ${!res ? `<p>${r.channel === 'presencial' ? 'Tu caso ya está registrado. Puedes ir a atención presencial cuando quieras y volver aquí para ver si hay respuesta.' : `Te contactamos por ${e(CANAL[r.channel] ?? r.channel)} en máximo ${e(r.etaHours)} horas desde que abriste el caso.`}</p>` : `
      <div class="puerta-v2"><p class="etiqueta">${res.type === 'referred' ? 'Te recomendamos' : 'Tu puerta'}</p><h3 class="autoridad">${e(res.authority)}</h3><p>${e(res.explanation)}</p></div>
      ${res.note ? `<p><strong>Nota de quien revisó:</strong> ${e(res.note)}</p>` : ''}
      ${sello(res.legalBasis)}
      <details class="tecnico secundario"><summary>Datos técnicos</summary><p class="menor">La revisión quedó en el registro encadenado (${e(res.reviewDecisionId)}).</p></details>`}
    <div class="bloque"><h3>Atención presencial</h3><p>${e(r.inPerson.text)}</p></div>
  </article>`;
}
