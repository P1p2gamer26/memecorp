// Puertas de la portada (traídas de la V1: front/js/motor/rutas.js y front/js/vistas/inicio.js).
// Información preliminar: qué atiende cada puerta y, si el motor la tiene, la norma que la respalda (/api/puertas).
// La CSP no deja `style=""` en línea: el color de cada puerta se pone con setProperty al montar.
import { $, $$, e, icono, ICONO_PUERTA } from './util.js';
import { api } from './api.js';
import { sello } from './citas.js';

export const PUERTAS = {
  comisaria: { nombre: 'Comisaría de Familia', atiende: 'Violencia en la familia y cuota de alimentos.', color: '#8C2F5B' },
  inspeccion: { nombre: 'Inspección de Policía', atiende: 'Ruido, humo y otros problemas de convivencia con vecinos.', color: '#1F6B4F' },
  conciliacion: { nombre: 'Centro de conciliación', atiende: 'Acuerdos entre dos partes. A veces es obligatorio pasar por aquí antes de demandar.', color: '#B4540A' },
  equidad: { nombre: 'Conciliador en equidad o juez de paz', atiende: 'Conflictos del barrio que ambas partes quieren resolver por las buenas.', color: '#5B3FA0' },
  juez: { nombre: 'Juez', atiende: 'Devolución de un inmueble arrendado y cobro de deudas con documento firmado.', color: '#0943B5' },
};
export const PUERTAS_DEL_RETO = ['comisaria', 'inspeccion', 'conciliacion', 'equidad', 'juez'];
const AYUDA = 'Toca una puerta para saber qué atiende.';

const dibujo = (id) => `<span class="puerta" data-color="${id}" aria-hidden="true"><span class="puerta__luz"></span><span class="puerta__hoja"><span class="puerta__placa">${icono(ICONO_PUERTA[id])}</span><i></i><i></i><b></b></span></span>`;

export const calle = () => `<section class="calle-v2" aria-labelledby="calle-titulo">
  <h2 id="calle-titulo" class="sr">Las puertas más comunes</h2>
  <ul class="puertas">${PUERTAS_DEL_RETO.map((id) => `<li><button type="button" class="puerta-btn" data-puerta="${id}" aria-expanded="false" aria-controls="que-atiende">${dibujo(id)}<span class="puerta-btn__nombre">${e(PUERTAS[id].nombre)}</span></button></li>`).join('')}</ul>
  <div class="anden" id="que-atiende" aria-live="polite"><p>${AYUDA}</p></div>
</section>`;

let normas = null;
const pedirNormas = () => (normas ??= api('GET', '/api/puertas').then((r) => (r.error ? {} : r.puertas ?? {})).catch(() => ({})));

export function conectarCalle(raiz) {
  $$('[data-color]', raiz).forEach((p) => p.style.setProperty('--c', PUERTAS[p.dataset.color].color));
  const anden = $('#que-atiende', raiz);
  pedirNormas();
  $$('[data-puerta]', raiz).forEach((b) => b.addEventListener('click', async () => {
    const abierta = b.getAttribute('aria-expanded') === 'true';
    $$('[data-puerta]', raiz).forEach((x) => x.setAttribute('aria-expanded', 'false'));
    b.setAttribute('aria-expanded', String(!abierta));
    if (abierta) { anden.innerHTML = `<p>${AYUDA}</p>`; return; }
    const id = b.dataset.puerta, p = PUERTAS[id];
    anden.innerHTML = `<p><strong>${e(p.nombre)}:</strong> ${e(p.atiende.charAt(0).toLowerCase() + p.atiende.slice(1))}</p>`;
    const citas = (await pedirNormas())[id] ?? [];
    if (citas.length && b.getAttribute('aria-expanded') === 'true') anden.insertAdjacentHTML('beforeend', `<div class="anden__norma"><span>La respalda:</span> ${sello(citas, { claro: true })}</div>`);
  }));
}
