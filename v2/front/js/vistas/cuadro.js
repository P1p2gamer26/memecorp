// Cuadro para contar el problema. Se usa en la portada y en la conversación.
import { $, icono, anunciar } from '../util.js';

const Voz = window.SpeechRecognition || window.webkitSpeechRecognition;

export const cuadro = ({ id }) => `
  <form class="cuadro" novalidate>
    <label for="${id}">Tu problema</label>
    <div class="cuadro__caja">
      <textarea id="${id}" name="relato" rows="1" maxlength="2000" aria-describedby="${id}-nota ${id}-error" placeholder="Por ejemplo: mi vecino hace ruido y no me deja dormir"></textarea>
      ${Voz ? `<button type="button" class="redondo redondo--voz" data-voz aria-pressed="false" aria-label="Dictar con la voz">${icono('micro')}</button>` : ''}
      <button type="submit" class="redondo redondo--enviar" aria-label="Enviar">${icono('enviar')}</button>
    </div>
    <p class="cuadro__error" id="${id}-error" role="alert"></p>
    <div class="cuadro__nota"><p id="${id}-nota">Orienta, no da asesoría jurídica. No escribas nombres, cédulas ni direcciones.</p>
      <details class="cuadro__mas"><summary>Qué pasa con lo que escribes</summary><p>Te responde un sistema automático, no una persona. No necesitamos tus datos personales. Lo que cuentas no se guarda, salvo que abras un caso y lo autorices: en ese caso se guarda cifrado y se borra al resolverlo.</p></details></div>
  </form>`;

export function conectarCuadro(raiz, alEnviar) {
  const f = $('form.cuadro', raiz), c = $('textarea', f), err = $('.cuadro__error', f);
  const crecer = () => { c.style.height = 'auto'; c.style.height = `${Math.min(c.scrollHeight, 220)}px`; };
  c.addEventListener('input', () => { crecer(); if (c.value.trim()) { err.textContent = ''; c.removeAttribute('aria-invalid'); } });
  c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); f.requestSubmit(); } });
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const t = c.value.trim();
    if (!t) { err.textContent = 'Escribe qué te pasa para poder orientarte. Con una frase basta.'; c.setAttribute('aria-invalid', 'true'); c.focus(); return; }
    c.value = ''; crecer(); alEnviar(t);
  });
  const b = $('[data-voz]', f);
  if (b) {
    let oye = null;
    b.addEventListener('click', () => {
      if (oye) { oye.stop(); return; }
      oye = new Voz(); oye.lang = 'es-CO'; oye.interimResults = true;
      const antes = c.value ? `${c.value} ` : '';
      oye.onresult = (r) => { c.value = antes + [...r.results].map((x) => x[0].transcript).join(''); crecer(); };
      oye.onerror = () => { err.textContent = 'No pudimos oírte. Revisa el permiso del micrófono o escribe.'; };
      oye.onend = () => { oye = null; b.setAttribute('aria-pressed', 'false'); c.focus(); };
      oye.start(); b.setAttribute('aria-pressed', 'true');
      $('.cuadro__nota p', f).textContent = 'Te estamos oyendo. Tu navegador puede enviar el audio a su proveedor para convertirlo en texto; nosotros no lo guardamos.';
      anunciar('Micrófono encendido');
    });
  }
  return c;
}
