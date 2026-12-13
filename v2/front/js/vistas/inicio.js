// Portada, como la de la V1 (front/js/vistas/inicio.js): título, cuadro para contar el problema, ejemplos,
// la calle con las 5 puertas del reto y el andén que dice qué atiende cada una. Al fondo, el Palacio de Justicia
// en ASCII (palacio.js, decorativo). Al enviar, el relato pasa a la conversación (#/puerta) por sessionStorage.
import { $, $$, e } from '../util.js';
import { cuadro, conectarCuadro } from './cuadro.js';
import { palacio } from './palacio.js';
import { filaPuertas, conectarPuertas, AYUDA } from '../puertas.js';

export const titulo = 'Inicio';
export const descripcion = 'Cuenta tu problema con tus palabras y te decimos a qué autoridad ir, qué hacer paso a paso y qué norma lo respalda.';
const EJEMPLOS = ['El papá de mi hijo no pasa la cuota', 'El inquilino no paga el arriendo', 'El vecino pone música toda la noche', 'Me deben plata y no hay nada firmado'];

export function montar(main) {
  main.innerHTML = `
  <section class="amanecer">
    <div class="fondo-palacio" aria-hidden="true"><canvas class="palacio"></canvas><div class="velo"></div></div>
    <div class="ancho amanecer__texto">
      <h1 tabindex="-1">¿A qué puerta toco?</h1>
      <p class="entrada">Cuéntanos qué te pasa, con tus palabras. Te decimos a qué autoridad ir, qué hacer paso a paso y qué norma lo respalda.</p>
      ${cuadro({ id: 'relato-inicio' })}
      <ul class="ejemplos" aria-label="Ejemplos">${EJEMPLOS.map((t) => `<li><button type="button" data-ejemplo>${e(t)}</button></li>`).join('')}</ul>
    </div>
    <div class="calle">
      <div class="ancho">${filaPuertas()}</div>
    </div>
    <div class="anden"><div class="ancho" id="que-atiende" aria-live="polite"><p>${AYUDA}</p></div></div>
  </section>`;
  palacio($('.palacio', main));
  conectarPuertas(main);
  conectarCuadro(main, (texto) => { sessionStorage.setItem('relato-pendiente', texto); location.hash = '#/puerta'; });
  $$('[data-ejemplo]', main).forEach((b) => b.addEventListener('click', () => { const c = $('#relato-inicio'); c.value = b.textContent; c.focus(); c.dispatchEvent(new Event('input', { bubbles: true })); }));
}
