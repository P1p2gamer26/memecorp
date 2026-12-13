// La evidencia de cada respuesta: el «sello de la norma» (siempre visible) y la ficha de la cita (al tocarlo).
// Toda cita que llega aquí ya fue comprobada palabra por palabra contra el texto oficial al arrancar el motor
// (rules/sources.mjs), por eso el sello lleva ✓ y la ficha lo dice con palabras.
import { e, icono } from './util.js';

const nombre = (c) => c.norm ?? c.sourceTitle ?? c.sourceId ?? 'Norma';
export const articulo = (c) => c.articleLabel ?? (c.article ? (/^\d/.test(String(c.article)) ? `art. ${c.article}` : String(c.article)) : '');
const etiqueta = (c) => [nombre(c), articulo(c)].filter(Boolean).join(' · ');

// Ficha de una cita: cabecera (norma y artículo), la cita literal y el pie con la garantía y la fuente.
export function fichas(list = [], { claro = false, id = false } = {}) {
  if (!list.length) return '';
  return `<ul class="fichas${claro ? ' fichas--claro' : ''}">${list.map((c) => `<li class="ficha-cita">
    <p class="ficha-cita__norma">${e(etiqueta(c))}</p>
    <blockquote class="ficha-cita__texto"><p>${e(c.quote)}</p></blockquote>
    <p class="ficha-cita__pie"><span class="ficha-cita__ok">✓ Copiada tal cual del texto oficial</span>${c.consultedAt ? ` · consultado ${e(c.consultedAt)}` : ''}${id && c.sourceId ? ` · ${e(c.sourceId)}` : ''}${c.url ? ` · <a href="${e(c.url)}" rel="noreferrer" target="_blank">Leer el texto oficial${icono('externo')}<span class="sr"> (abre en otra pestaña)</span></a>` : ''}</p>
  </li>`).join('')}</ul>`;
}

// Sello: pastilla con la primera norma y cuántas más. Es el resumen de un <details>, así se abre con teclado.
export function sello(list = [], opciones = {}) {
  if (!list.length) return '';
  const [c] = list, mas = list.length - 1;
  return `<details class="sello-norma${opciones.claro ? ' sello-norma--claro' : ''}"><summary>${icono('sello')}<span class="sello-norma__texto">${e(etiqueta(c))}</span>${mas ? `<span class="sello-norma__mas">+${mas}<span class="sr"> ${mas === 1 ? 'cita más' : 'citas más'}</span></span>` : ''}<span class="sello-norma__ok" aria-hidden="true">✓</span><span class="sr">, ${list.length === 1 ? 'cita verificada' : 'citas verificadas'}. Ver ${list.length === 1 ? 'la cita' : 'las citas'}.</span></summary>${fichas(list, opciones)}</details>`;
}

// Cuenta citas y normas distintas de una respuesta, para la línea «Respaldado por…».
export function contarRespaldo(listas) {
  const citas = new Set(), normas = new Set();
  for (const c of listas.flat().filter(Boolean)) {
    citas.add(`${c.sourceId ?? nombre(c)}|${c.article ?? c.articleLabel ?? ''}|${c.quote}`);
    normas.add(c.sourceId ?? nombre(c));
  }
  return { citas: citas.size, normas: normas.size };
}
