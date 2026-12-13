import { $, $$, e, icono, anunciar } from './util.js';
import { sesion } from './servicio.js';

const VISTAS = {
  '': () => import('./vistas/inicio.js'),
  puerta: () => import('./vistas/puerta.js'),
  procesos: () => import('./vistas/procesos.js'),
  entrar: () => import('./vistas/entrar.js'),
  transparencia: () => import('./vistas/transparencia.js'),
  estadisticas: () => import('./vistas/estadisticas.js'),
  cuentas: () => import('./vistas/cuentas.js'),
};
const MENU = [['puerta', '¿A qué puerta toco?'], ['procesos', 'Mis procesos al día'], ['estadisticas', 'Estadísticas'], ['transparencia', 'Cómo funciona']];

const ajustes = (() => { try { return JSON.parse(localStorage.getItem('ajustes')) || {}; } catch { return {}; } })();
const TAM = [100, 112.5, 125, 150];
// El tema oscuro aplica en las páginas de trabajo. La portada ya es oscura y no cambia.
let enInicio = true;
function aplicar() {
  document.documentElement.dataset.tema = ajustes.oscuro && !enInicio ? 'oscuro' : '';
  document.documentElement.style.fontSize = `${TAM[ajustes.tam || 0]}%`;
  document.documentElement.dataset.contraste = ajustes.contraste ? 'alto' : '';
  localStorage.setItem('ajustes', JSON.stringify(ajustes));
}

function cabecera(actual) {
  const p = sesion.actual;
  $('#cabecera').innerHTML = `
    <div class="cabecera__fila ancho">
      <a class="marca" href="#/" aria-label="Mi Justicia, ir al inicio"><span class="marca__nombre">Mi Justicia</span><span class="marca__raya" aria-hidden="true"></span><span class="marca__lema">Centro de dudas, contacto y procesos</span></a>
      <nav aria-label="Principal"><ul>${MENU.map(([r, t]) => `<li><a href="#/${r}" ${r === actual ? 'aria-current="page"' : ''}>${t}</a></li>`).join('')}</ul></nav>
      <div class="cabecera__util">
        <div class="ajustes" role="group" aria-label="Accesibilidad">
          <button type="button" data-ajuste="menos" aria-label="Letra más pequeña">A−</button>
          <button type="button" data-ajuste="mas" aria-label="Letra más grande">A+</button>
          <button type="button" data-ajuste="contraste" aria-pressed="${Boolean(ajustes.contraste)}" aria-label="Alto contraste">${icono('contraste')}</button>
          <button type="button" data-ajuste="oscuro" aria-pressed="${Boolean(ajustes.oscuro)}" aria-label="Tema oscuro" title="Tema oscuro, para trabajar muchas horas" ${actual && VISTAS[actual] ? '' : 'hidden'}>${icono('luna')}</button>
        </div>
        ${p ? `<button type="button" class="btn btn--claro" id="salir">Salir<span class="sr"> de ${e(p.nombre)}</span></button>` : '<a class="btn btn--claro" href="#/entrar">Entrar</a>'}
      </div>
    </div>`;
}
// Enlace a la presentación del proyecto. Se toma de config.js.
const pres = $('#presentacion');
if (pres && /^(https:\/\/|\/[^/])/.test(window.CONFIG?.presentacion || '')) { pres.href = window.CONFIG.presentacion; pres.hidden = false; }
$('#pie').innerHTML = `<div class="ancho pie__fila">
  <div><p class="pie__marca">Mi Justicia</p><p>Centro de dudas, contacto y procesos.</p><p>Prototipo para el GovTech Hackathon 2026, reto de MinJusticia y Rama Judicial. Orienta, no presta asesoría jurídica.</p></div>
  <div><h2>Si es urgente</h2><ul><li><a href="tel:123">123, emergencias</a></li><li><a href="tel:155">155, violencia contra la mujer</a></li><li><a href="tel:141">141, niñas, niños y adolescentes</a></li><li><a href="tel:106">106, salud mental</a></li></ul></div>
  <div><h2>Sobre este sitio</h2><ul><li><a href="#/transparencia">Cómo funciona la inteligencia artificial</a></li><li><a href="#/transparencia/datos">Tratamiento de datos</a></li><li><a href="#/transparencia/accesibilidad">Accesibilidad</a></li><li><a href="https://www.gov.co" rel="noreferrer">Ir a GOV.CO, el portal oficial</a></li></ul></div></div>`;

document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-ajuste]');
  if (a) {
    const k = a.dataset.ajuste;
    if (k === 'contraste') { ajustes.contraste = !ajustes.contraste; a.setAttribute('aria-pressed', ajustes.contraste); }
    else if (k === 'oscuro') { ajustes.oscuro = !ajustes.oscuro; a.setAttribute('aria-pressed', ajustes.oscuro); }
    else ajustes.tam = Math.max(0, Math.min(TAM.length - 1, (ajustes.tam || 0) + (k === 'mas' ? 1 : -1)));
    aplicar();
    if (k === 'oscuro') anunciar(ajustes.oscuro ? 'Tema oscuro activado' : 'Tema claro activado');
    else if (k !== 'contraste') anunciar(`Letra al ${TAM[ajustes.tam]} por ciento`);
  }
  if (ev.target.closest('#salir')) { sesion.salir(); location.hash = '#/'; pintar(); }
  // Los saltos internos no deben pasar por el enrutador.
  if (ev.target.closest('.saltar')) { ev.preventDefault(); $('#contenido').focus(); }
});

let primera = true, turno = 0;
async function pintar() {
  const mio = ++turno;
  const [vista = '', sub = ''] = location.hash.replace(/^#\/?/, '').split('/');
  const cargar = VISTAS[vista] || VISTAS[''];
  cabecera(vista);
  enInicio = !(vista && VISTAS[vista]); aplicar();
  const main = $('#contenido');
  const modulo = await cargar();
  if (mio !== turno) return;
  main.className = `vista-${vista || 'inicio'}`;
  await modulo.montar(main, sub);
  if (mio !== turno) return;
  document.title = `${modulo.titulo} | Mi Justicia (prototipo)`;
  if (!primera && !sub) { scrollTo(0, 0); ($('h1', main) || main).focus?.({ preventScroll: true }); anunciar(modulo.titulo); }
  if (sub) document.getElementById(sub)?.scrollIntoView();
  primera = false;
}
addEventListener('hashchange', pintar);
aplicar();
pintar();
