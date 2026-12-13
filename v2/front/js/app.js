import { $, e, icono, anunciar } from './util.js';

const VISTAS = {
  '': () => import('./vistas/inicio.js'),
  puerta: () => import('./vistas/puerta.js'),
  caso: () => import('./vistas/caso.js'),
  revision: () => import('./vistas/revisor.js'),
  transparencia: () => import('./vistas/transparencia.js'),
  panel: () => import('./vistas/panel.js'),
  estadisticas: () => import('./vistas/estadisticas.js'),
};
// La persona ve primero lo suyo; lo del jurado y el equipo va aparte, a un clic.
const MENU = [['puerta', 'Orientarme'], ['caso', 'Consultar mi caso'], ['estadisticas', 'Estadísticas']];
const EQUIPO = [['transparencia', 'Cómo funciona'], ['panel', 'Panel de confianza'], ['revision', 'Panel de revisión']];
const enlace = ([r, t], actual) => `<li><a href="#/${r}" ${r === actual ? 'aria-current="page"' : ''}>${e(t)}</a></li>`;

const ajustes = (() => { try { return JSON.parse(localStorage.getItem('ajustes')) || {}; } catch { return {}; } })();
const TAM = [100, 112.5, 125, 150];
function aplicar() {
  document.documentElement.style.fontSize = `${TAM[ajustes.tam || 0]}%`;
  document.documentElement.dataset.contraste = ajustes.contraste ? 'alto' : '';
  localStorage.setItem('ajustes', JSON.stringify(ajustes));
}

function cabecera(actual) {
  $('#cabecera').innerHTML = `
    <div class="cabecera__fila ancho">
      <a class="marca" href="#/" aria-label="¿A qué puerta toco?, ir al inicio">¿A qué puerta toco?<span aria-hidden="true"></span></a>
      <nav aria-label="Principal"><ul>${MENU.map((m) => enlace(m, actual)).join('')}</ul></nav>
      <div class="cabecera__util">
        <details class="equipo${EQUIPO.some(([r]) => r === actual) ? ' equipo--actual' : ''}">
          <summary><span class="equipo__largo">Transparencia y equipo</span><span class="equipo__corto" aria-hidden="true">Equipo</span></summary>
          <ul>${EQUIPO.map((m) => enlace(m, actual)).join('')}</ul>
        </details>
        <div class="ajustes" role="group" aria-label="Accesibilidad">
          <button type="button" data-ajuste="menos" aria-label="Letra más pequeña">A−</button>
          <button type="button" data-ajuste="mas" aria-label="Letra más grande">A+</button>
          <button type="button" data-ajuste="contraste" aria-pressed="${Boolean(ajustes.contraste)}" aria-label="Alto contraste">${icono('contraste')}</button>
        </div>
      </div>
    </div>`;
}

$('#pie').innerHTML = `<div class="ancho pie__fila">
  <div><p class="pie__marca">¿A qué puerta toco? · V2</p><p>Prototipo para el GovTech Hackathon 2026, reto de MinJusticia. Orienta; no presta asesoría jurídica. Cada respuesta cita la norma de una fuente oficial verificada.</p></div>
  <div><h2>Si es urgente</h2><ul><li>Fiscalía: línea gratuita <a href="tel:122">122</a> desde celular, 24 horas <span class="menor">(fuente SRC-021)</span></li><li>Comisaría de Familia de tu municipio, si la violencia viene de la familia <span class="menor">(Ley 294 de 1996, art. 4)</span></li><li class="menor">El número general de emergencias está pendiente de una fuente verificada en esta herramienta.</li></ul></div>
  <div><h2>Sobre este sitio</h2><ul><li><a href="#/transparencia">Cómo funciona: reglas y fuentes</a></li><li><a href="#/panel">Panel de confianza</a></li><li><a href="#/revision">Panel de revisión</a></li><li><a href="#/caso">Consultar mi caso</a></li><li><a href="https://www.gov.co" rel="noreferrer">Ir a GOV.CO, el portal oficial</a></li></ul></div></div>`;

document.addEventListener('keydown', (ev) => { const d = $('.equipo[open]'); if (ev.key === 'Escape' && d) { d.open = false; $('summary', d).focus(); } });
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-ajuste]');
  if (a) {
    const k = a.dataset.ajuste;
    if (k === 'contraste') { ajustes.contraste = !ajustes.contraste; a.setAttribute('aria-pressed', ajustes.contraste); }
    else ajustes.tam = Math.max(0, Math.min(TAM.length - 1, (ajustes.tam || 0) + (k === 'mas' ? 1 : -1)));
    aplicar();
    if (k !== 'contraste') anunciar(`Letra al ${TAM[ajustes.tam]} por ciento`);
  }
  const abierto = $('.equipo[open]');
  if (abierto && (!abierto.contains(ev.target) || ev.target.closest('a'))) abierto.open = false;
  // Índices dentro de una página: el hash es del enrutador, así que se desplaza sin cambiarlo.
  const ir = ev.target.closest('.indice a[href^="#"]:not([href^="#/"])');
  if (ir) {
    ev.preventDefault();
    const destino = document.getElementById(ir.getAttribute('href').slice(1));
    if (destino) { if (!destino.hasAttribute('tabindex')) destino.setAttribute('tabindex', '-1'); destino.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); destino.focus({ preventScroll: true }); }
  }
  if (ev.target.closest('.saltar')) { ev.preventDefault(); $('#contenido').focus(); }
});

let primera = true, turno = 0;
async function pintar() {
  const mio = ++turno;
  const [vista = '', sub = ''] = location.hash.replace(/^#\/?/, '').split('/');
  const cargar = VISTAS[vista] || VISTAS[''];
  cabecera(VISTAS[vista] ? vista : '');
  const main = $('#contenido');
  const modulo = await cargar();
  if (mio !== turno) return;
  main.className = `vista-${VISTAS[vista] ? vista || 'inicio' : 'inicio'}`;
  await modulo.montar(main, decodeURIComponent(sub));
  if (mio !== turno) return;
  document.title = `${modulo.titulo} | ¿A qué puerta toco? (prototipo V2)`;
  if (modulo.descripcion) for (const m of document.querySelectorAll('meta[name="description"], meta[property="og:description"]')) m.content = modulo.descripcion;
  const og = document.querySelector('meta[property="og:title"]'); if (og) og.content = document.title;
  if (!primera) { scrollTo(0, 0); ($('h1', main) || main).focus?.({ preventScroll: true }); anunciar(modulo.titulo); }
  primera = false;
}
addEventListener('hashchange', pintar);
aplicar();
pintar();
