import { e } from '../util.js';
import { api } from '../api.js';

export const titulo = 'Estadísticas';
export const descripcion = 'Qué problemas llegan, dónde y cuándo: casos orientados, sin datos de las personas.';

// Traída de la V1 (front/js/vistas/estadisticas.js). Datos agregados de /api/estadisticas (v2/stats/estadisticas.mjs),
// que lee los casos de la V1 en ClickHouse. Un grupo con menos de 5 casos llega como null: nunca se muestra su número.
// La CSP de la V2 no deja `style=""` en línea: los valores van en data-* y se aplican con setProperty en `estilar`.
const SEDE = {
  comisaria_familia: 'comisaría de familia', inspeccion_policia: 'inspección de policía', centro_conciliacion: 'centro de conciliación',
  consultorio_juridico: 'consultorio jurídico', casa_justicia: 'casa de justicia', notaria: 'notaría', icbf: 'centro zonal del ICBF',
  denuncia_policia: 'punto de denuncia', fiscalia_ura: 'fiscalía (URI)',
};
const RIESGO = { peligro: 'Peligro para la persona', menor: 'Posible abuso a un menor', vida: 'Riesgo para la propia vida' };
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DIAS_LARGO = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const num = (n) => new Intl.NumberFormat('es-CO').format(n);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const cuantos = (n, min) => (n == null ? `menos de ${min}` : num(n));

// Proyección plana del territorio continental; San Andrés va en un recuadro aparte.
const W = 600, LON0 = -79.2, LON1 = -66.8, LAT0 = -4.3, LAT1 = 12.6, K = W / (LON1 - LON0), H = Math.round((LAT1 - LAT0) * K);
function xy([lat, lon]) {
  if (lon < -79.5) return [70 + (lon + 81.7) * K * 3, 78 - (lat - 12.55) * K * 3]; // San Andrés y Providencia
  return [(lon - LON0) * K, (LAT1 - lat) * K];
}

function mapa(d) {
  const pts = Object.values(d.coords).filter((c) => c[0] != null).map(xy).map(([x, y]) => `cx="${x.toFixed(1)}" cy="${y.toFixed(1)}"`);
  // Sin un contorno descargado: cada municipio es una mancha, y juntas dibujan la silueta del país.
  const tierra = pts.map((p) => `<circle ${p} r="11"/>`).join('');
  const fondo = pts.map((p) => `<circle ${p} r="1.6"/>`).join('');
  const casos = d.municipios.filter((m) => d.coords[m.municipio]?.[0] != null).sort((a, b) => (b.n ?? 0) - (a.n ?? 0));
  const puntos = casos.map((m, i) => {
    const c = d.coords[m.municipio];
    const [x, y] = xy(c);
    const r = m.n == null ? 2 : 3 + Math.sqrt(m.n) * 1.9;
    const t = `${c[2]}: ${cuantos(m.n, d.minimo)} casos${m.tramite ? `. Más común: ${d.titulos[m.tramite] || m.tramite}` : ''}`;
    return `<circle class="${m.n == null ? 'poco' : 'caso'}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" data-i="${Math.min(i, 60)}"><title>${e(t)}</title></circle>`;
  }).join('');
  const top = casos[0];
  return `<svg class="mapa-casos" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de Colombia con los casos por municipio. ${top ? e(`El que más tiene es ${d.coords[top.municipio][2]}, con ${cuantos(top.n, d.minimo)}.`) : ''} La lista de al lado tiene los mismos datos.">
    <g class="mapa-casos__tierra">${tierra}</g><g class="mapa-casos__fondo">${fondo}</g>
    <rect class="mapa-casos__recuadro" x="8" y="8" width="118" height="104" rx="6"/><text x="16" y="26">San Andrés</text>
    <g>${puntos}</g></svg>`;
}

function calor(horas, campo, min) {
  const celdas = new Map(horas.map((h) => [`${h.dia}-${h.h}`, h[campo]]));
  const max = Math.max(1, ...horas.map((h) => h[campo] ?? 0));
  let pico = null;
  for (const h of horas) if (h[campo] != null && (!pico || h[campo] > pico[campo])) pico = h;
  const filas = DIAS.map((dia, i) => `<div class="calor__fila"><span>${dia}</span>${Array.from({ length: 24 }, (_, h) => {
    const n = celdas.get(`${i + 1}-${h}`);
    const txt = `${dia} ${h}:00, ${n === undefined ? 'sin casos' : cuantos(n, min)}`;
    return n == null
      ? `<i class="${n === null ? 'poco' : ''}" title="${txt}"></i>`
      : `<i data-a="${Math.round((n / max) * 100)}" title="${txt}"></i>`;
  }).join('')}</div>`).join('');
  const resumen = pico ? `La hora con más casos es el ${DIAS_LARGO[pico.dia - 1]} a las ${pico.h}:00, con ${num(pico[campo])}.` : 'Aún no hay suficientes casos.';
  return `<div class="calor" role="img" aria-label="${e(resumen)}">${filas}<div class="calor__fila calor__horas"><span></span>${Array.from({ length: 24 }, (_, h) => `<b>${h % 6 ? '' : h}</b>`).join('')}</div></div><p class="menor">${e(resumen)}</p>`;
}

function estilar(raiz) {
  raiz.querySelectorAll('[data-i]').forEach((c) => c.style.setProperty('--i', c.dataset.i));
  raiz.querySelectorAll('[data-a]').forEach((c) => c.style.setProperty('--a', `${c.dataset.a}%`));
  raiz.querySelectorAll('[data-ancho]').forEach((c) => { c.style.width = `${c.dataset.ancho}%`; });
}

function pintar(main, d) {
  d.minimo = Number(d.minimo) || 5;
  const r = d.resumen[0];
  const t = (id) => e(d.titulos[id] || id);
  const tramites = d.tramites.filter((x) => x.n != null).slice(0, 10);
  const maxT = Math.max(1, ...tramites.map((x) => x.n));
  const nombre = (m) => e(d.coords[m]?.[2] || m);
  main.innerHTML = `<div class="ancho pagina estad">
    <h1 tabindex="-1">Qué problemas llegan, dónde y cuándo</h1>
    <p class="entrada">Cada vez que alguien recibe una orientación, guardamos una fila sin datos suyos: el tipo de problema, el municipio y la hora. Nunca lo que escribió.</p>
    <p class="menor estad__fuente">${e(d.fuente || 'Casos orientados por la V1.')}</p>
    <dl class="cifras">
      <div><dt>Casos orientados</dt><dd>${num(r.total)}</dd></div>
      <div><dt>Municipios</dt><dd>${num(r.municipios)}</dd></div>
      <div><dt>Enviados a una persona</dt><dd>${pct(r.remitidos, r.total)} %</dd></div>
      <div><dt>Con señal de riesgo</dt><dd>${pct(r.con_riesgo, r.total)} %</dd></div>
    </dl>
    <h2>Dónde ocurren</h2>
    <div class="estad__mapa">
      ${mapa(d)}
      <div><h3>Municipios con más casos</h3>
        <ol class="ranking">${d.municipios.filter((m) => m.n != null).slice(0, 10).map((m) => `<li><span>${nombre(m.municipio)}<small>${t(m.tramite)}</small></span><b>${num(m.n)}</b></li>`).join('')}</ol>
        <p class="menor">Los círculos amarillos son casos: más grande, más casos. Los puntos azules son municipios con alguna oficina de justicia en los datos abiertos, y los celestes pequeños tienen menos de ${d.minimo} casos.</p></div>
    </div>
    <h2>Qué problemas</h2>
    <ul class="barras">${tramites.map((x) => `<li><span>${t(x.tramite)}</span><div><i data-ancho="${((x.n / maxT) * 100).toFixed(1)}"></i></div><b>${num(x.n)}</b><small>${x.pct_remitido} % a una persona</small></li>`).join('')}</ul>
    <h2>Cuándo</h2>
    <div class="estad__alternar" role="group" aria-label="Qué casos mostrar">
      <button type="button" class="btn btn--linea" aria-pressed="true" data-campo="n">Todos</button>
      <button type="button" class="btn btn--linea" aria-pressed="false" data-campo="violencia">Violencia y riesgo</button>
    </div>
    <div id="calor">${calor(d.horas, 'n', d.minimo)}</div>
    ${d.riesgo.length ? `<h2>Señales de riesgo</h2><ul class="riesgos">${d.riesgo.map((x) => `<li><b>${cuantos(x.n, d.minimo)}</b> ${e(RIESGO[x.riesgo] || x.riesgo)}</li>`).join('')}</ul>
      <p class="menor">En estos casos el sistema muestra primero las líneas de emergencia (123, 106, 141).</p>` : ''}
    ${d.sin_sede.length ? `<h2>Dónde faltan oficinas</h2>
      <p>Municipios donde el sistema recomendó una oficina que no aparece en los datos abiertos de ese municipio. Puede faltar la oficina o puede faltar el dato.</p>
      <ul class="faltan">${d.sin_sede.map((x) => `<li><b>${nombre(x.municipio)}</b> ${num(x.n)} casos necesitaban ${e(SEDE[x.tipo_sede] || x.tipo_sede)}</li>`).join('')}</ul>` : ''}
    <h2>Cómo cuidamos estos datos</h2>
    <p>No guardamos el relato, la dirección, la ubicación exacta, la IP ni nada que identifique a la persona. La hora se redondea. Todo grupo con menos de ${d.minimo} casos se muestra como «menos de ${d.minimo}», porque con pocos casos se podría reconocer a alguien, y los números se redondean de 5 en 5 para que no se puedan deducir restando. Datos del ${e(r.desde.slice(0, 10))} al ${e(r.hasta.slice(0, 10))}.</p>
  </div>`;
  main.querySelectorAll('[data-campo]').forEach((b) => { b.onclick = () => {
    main.querySelectorAll('[data-campo]').forEach((o) => o.setAttribute('aria-pressed', o === b));
    main.querySelector('#calor').innerHTML = calor(d.horas, b.dataset.campo, d.minimo);
    estilar(main.querySelector('#calor'));
  }; });
  estilar(main);
}

export async function montar(main) {
  main.innerHTML = '<div class="ancho pagina"><h1 tabindex="-1">Estadísticas</h1><p role="status">Cargando…</p></div>';
  const d = await api('GET', '/api/estadisticas');
  if (d.error || !d.resumen?.length) {
    main.querySelector('[role=status]').textContent = 'Las estadísticas no están disponibles ahora. Intenta más tarde.';
    return;
  }
  pintar(main, d);
}
