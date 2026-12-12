import { $, $$, e, icono, ICONO_PUERTA } from '../util.js';
import { PUERTAS, PUERTAS_DEL_RETO } from '../motor/rutas.js';
import { cuadro, conectarCuadro } from './cuadro.js';

export const titulo = 'Inicio';
const EJEMPLOS = ['El papá de mi hijo no pasa la cuota', 'El inquilino no paga el arriendo', 'El vecino pone música toda la noche', 'Me deben plata y no hay nada firmado'];

export const puerta = (id, extra = '') => `<span class="puerta ${extra}" style="--c:${PUERTAS[id].color}" aria-hidden="true"><span class="puerta__luz"></span><span class="puerta__hoja"><span class="puerta__placa">${icono(ICONO_PUERTA[id])}</span><i></i><i></i><b></b></span></span>`;

export function montar(main) {
  main.innerHTML = `
  <section class="amanecer">
    <div class="ancho amanecer__texto">
      <h1 tabindex="-1">¿A qué puerta toco?</h1>
      <p class="entrada">Cuéntanos qué te pasa, con tus palabras. Te decimos a qué autoridad ir, por qué y qué llevar.</p>
      ${cuadro({ id: 'relato-inicio' })}
      <ul class="ejemplos" aria-label="Ejemplos">${EJEMPLOS.map((t) => `<li><button type="button" data-ejemplo>${e(t)}</button></li>`).join('')}</ul>
    </div>
    <div class="calle">
      <svg class="montes" viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true"><path d="M0 150 130 96l90 34 150-88 120 70 130-46 170 84 160-96 130 62 150-74 210 92v120H0z"/><path d="M0 196 180 150l140 30 190-58 180 60 210-50 200 46 180-40 160 36v60H0z"/></svg>
      <div class="ancho"><ul class="puertas">${PUERTAS_DEL_RETO.map((id) => `<li><button type="button" class="puerta-btn" data-puerta="${id}" aria-expanded="false" aria-controls="que-atiende">${puerta(id)}<span class="puerta-btn__nombre">${e(PUERTAS[id].nombre)}</span></button></li>`).join('')}</ul></div>
    </div>
    <div class="anden"><p class="ancho" id="que-atiende" aria-live="polite">Toca una puerta para saber qué atiende.</p></div>
  </section>
  <section class="litigas"><div class="ancho litigas__fila">
    <div><h2>¿Eres abogado y llevas muchos procesos?</h2><p>Mis procesos al día reúne en una sola vista las novedades, los accesos a expedientes, las solicitudes y las audiencias que hoy están en seis plataformas.</p></div>
    <a class="btn btn--azul" href="#/procesos">Ver mis procesos</a>
  </div></section>`;
  conectarCuadro(main, (texto) => { sessionStorage.setItem('relato-pendiente', texto); location.hash = '#/puerta'; });
  $$('[data-ejemplo]', main).forEach((b) => b.addEventListener('click', () => { const c = $('#relato-inicio'); c.value = b.textContent; c.focus(); c.dispatchEvent(new Event('input', { bubbles: true })); }));
  $$('[data-puerta]', main).forEach((b) => b.addEventListener('click', () => {
    const abierta = b.getAttribute('aria-expanded') === 'true';
    $$('[data-puerta]', main).forEach((x) => x.setAttribute('aria-expanded', 'false'));
    b.setAttribute('aria-expanded', String(!abierta));
    const p = PUERTAS[b.dataset.puerta];
    $('#que-atiende').textContent = abierta ? 'Toca una puerta para saber qué atiende.' : `${p.nombre}: ${p.atiende.charAt(0).toLowerCase()}${p.atiende.slice(1)}`;
  }));
}
