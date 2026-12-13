import { $, e, icono, anunciar } from './util.js';

const VISTAS = {
  '': () => import('./vistas/puerta.js'),
  caso: () => import('./vistas/caso.js'),
  revision: () => import('./vistas/revisor.js'),
  transparencia: () => import('./vistas/transparencia.js'),
  panel: () => import('./vistas/panel.js'),
};
const MENU = [['', '¿A qué puerta toco?'], ['caso', 'Consultar mi caso'], ['transparencia', 'Cómo funciona'], ['panel', 'Panel de confianza'], ['revision', 'Panel de revisión']];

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
      <nav aria-label="Principal"><ul>${MENU.map(([r, t]) => `<li><a href="#/${r}" ${r === actual ? 'aria-current="page"' : ''}>${e(t)}</a></li>`).join('')}</ul></nav>
      <div class="cabecera__util">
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
  <div><h2>Sobre este sitio</h2><ul><li><a href="#/transparencia">Reglas, fuentes y métricas</a></li><li><a href="#/caso">Consultar un caso</a></li><li><a href="https://www.gov.co" rel="noreferrer">Ir a GOV.CO, el portal oficial</a></li></ul></div></div>`;

document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-ajuste]');
  if (a) {
    const k = a.dataset.ajuste;
    if (k === 'contraste') { ajustes.contraste = !ajustes.contraste; a.setAttribute('aria-pressed', ajustes.contraste); }
    else ajustes.tam = Math.max(0, Math.min(TAM.length - 1, (ajustes.tam || 0) + (k === 'mas' ? 1 : -1)));
    aplicar();
    if (k !== 'contraste') anunciar(`Letra al ${TAM[ajustes.tam]} por ciento`);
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
  main.className = `vista-${vista || 'puerta'}`;
  await modulo.montar(main, decodeURIComponent(sub));
  if (mio !== turno) return;
  document.title = `${modulo.titulo} | ¿A qué puerta toco? (prototipo V2)`;
  if (!primera) { scrollTo(0, 0); ($('h1', main) || main).focus?.({ preventScroll: true }); anunciar(modulo.titulo); }
  primera = false;
}
addEventListener('hashchange', pintar);
aplicar();
pintar();
