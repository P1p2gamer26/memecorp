import { $, $$, e, icono, fecha, hora, plural, anunciar, copiar } from '../util.js';
import { sesion, tablero, guardado } from '../servicio.js';

export const titulo = 'Mis procesos al día';
const ETAPAS = ['Radicada', 'Recibida', 'Incorporada', 'En revisión', 'Tramitada'];
const LARGA = { weekday: 'long', day: 'numeric', month: 'long' };
const PAG = 25;
let d, perfil, vista, revisadas, desvinculadas, raiz;
let filtro = { q: '', j: '', hasta: PAG };

export async function montar(main, sub) {
  raiz = main; perfil = sesion.actual; raiz.onclick = null;
  if (perfil?.tipo !== 'abogado') {
    main.innerHTML = `<div class="ancho ancho--lectura pagina"><h1 tabindex="-1">Mis procesos al día</h1>
      <p class="entrada">Una sola vista para saber qué cambió en tus procesos, a qué expedientes tienes acceso y qué requiere tu atención.</p>
      <p>${perfil ? 'Entraste como ciudadanía. Esta sección es para quien litiga.' : 'Esta sección es para quien litiga.'} Entra con una cuenta de prueba de abogado. Cada cuenta ve solo sus procesos.</p>
      <p><a class="btn btn--azul" href="#/entrar">Elegir cuenta</a></p></div>`;
    return;
  }
  d = await tablero(perfil.id);
  revisadas = new Set(guardado.leer(perfil.id, 'revisadas', []));
  desvinculadas = new Set(guardado.leer(perfil.id, 'desvinculadas', []));
  for (const r of guardado.leer(perfil.id, 'agregados', [])) {
    d.procesos.unshift({ id: `A${r}`, alias: 'Agregado por ti', radicado: r, clase: 'Por consultar', jurisdiccion: '', despacho: 'Se consulta en la próxima revisión', ciudad: '', fuente: 'CPNU', novedades: [], acceso: null, solicitud: null, audiencia: null });
  }
  const pedidos = guardado.leer(perfil.id, 'pedidos', {});
  d.procesos.forEach((p) => { if (pedidos[p.id] && p.acceso) p.acceso.pedido = pedidos[p.id]; });
  if (sub !== vista) filtro.hasta = PAG;
  vista = VISTAS[sub] ? sub : 'hoy';
  pintar();
}

// ---- Selecciones ----
const activa = (f) => !desvinculadas.has(f);
const pendientes = (p) => (activa(p.fuente) ? p.novedades.filter((n) => !revisadas.has(n.id)) : []);
const conNovedad = () => d.procesos.flatMap((p) => pendientes(p).map((n) => ({ p, n })));
const accesos = () => (activa('SGDE') ? d.procesos.filter((p) => p.acceso) : []);
const audiencias = () => (activa('Correo') ? d.procesos.filter((p) => p.audiencia).sort((a, b) => a.audiencia.cuando.localeCompare(b.audiencia.cuando)) : []);
const solicitudes = () => d.procesos.filter((p) => p.solicitud && activa(p.fuente)).sort((a, b) => b.solicitud.diasSinCambio - a.solicitud.diasSinCambio);
const filtrados = () => {
  const q = filtro.q.trim().toLowerCase();
  return d.procesos.filter((p) => (!filtro.j || p.jurisdiccion === filtro.j) && (!q || `${p.alias} ${p.radicado} ${p.despacho} ${p.ciudad} ${p.clase}`.toLowerCase().includes(q)));
};

// Ordena avisos. No calcula ni sugiere términos judiciales.
const atencion = () => [
  { t: 'Audiencias en los próximos 3 días', l: audiencias().filter((p) => p.audiencia.dias <= 3),
    f: (p) => [`${e(p.audiencia.tipo)}, ${fecha(p.audiencia.cuando, LARGA)}, ${hora(p.audiencia.cuando)}`, botonCalendario(p)] },
  { t: 'Hay novedad y no puedes abrir el expediente', l: accesos().filter((p) => p.acceso.estado === 'vencido' && !p.acceso.pedido && pendientes(p).length),
    f: (p) => [`${e(pendientes(p)[0].que)}. Tu acceso venció el ${fecha(p.acceso.vence)}`, botonAcceso(p)] },
  { t: 'Accesos a expedientes por vencer', l: accesos().filter((p) => p.acceso.estado === 'por vencer' && !p.acceso.pedido).sort((a, b) => a.acceso.dias - b.acceso.dias),
    f: (p) => [`Vence el ${fecha(p.acceso.vence, LARGA)}`, botonAcceso(p)] },
  { t: 'Solicitudes sin cambios hace más de 15 días', l: solicitudes().filter((p) => p.solicitud.etapa < 4 && p.solicitud.diasSinCambio > 15),
    f: (p) => [`${e(p.solicitud.que)}: ${ETAPAS[p.solicitud.etapa].toLowerCase()}, sin cambios hace ${p.solicitud.diasSinCambio} días`, ''] },
];

// ---- Piezas ----
const botonAcceso = (p) => (p.acceso.pedido
  ? `<span class="estado estado--quieto">Pedido el ${fecha(p.acceso.pedido)}</span>`
  : `<button type="button" class="btn btn--linea" data-pedir="${p.id}">Pedir acceso de nuevo<span class="sr">: ${e(p.alias)}</span></button>`);
const botonCalendario = (p) => `<button type="button" class="btn btn--linea" data-ics="${p.id}">Llevar al calendario<span class="sr">: ${e(p.alias)}</span></button>`;
const botonGestion = (p) => `<button type="button" class="btn btn--linea" data-gestion="${p.id}">Registrar gestión<span class="sr">: ${e(p.alias)}</span></button>`;
const fila = (p, texto, accion = '') => `<li class="fila">
  <div class="fila__quien"><strong>${e(p.alias)}</strong><span>${e(p.clase)}</span></div>
  <div class="fila__que"><div>${texto}</div><p class="menor">${e(p.despacho)}${p.ciudad ? `, ${e(p.ciudad)}` : ''}<br><span class="radicado">${e(p.radicado)}</span></p></div>
  <div class="fila__accion">${accion}${botonGestion(p)}</div></li>`;
const vacio = (t) => `<p class="vacio">${t}</p>`;
const botonMas = (n) => (n > filtro.hasta ? `<button type="button" class="btn btn--linea" id="mas">Mostrar ${Math.min(PAG, n - filtro.hasta)} más de ${n - filtro.hasta}</button>` : '');

function listaTodos() {
  const l = filtrados();
  if (!l.length) return vacio('Ningún proceso coincide. Borra la búsqueda o cambia la jurisdicción.');
  return `<p class="menor" role="status">${plural(l.length, 'proceso', 'procesos')}</p><ul class="filas">${l.slice(0, filtro.hasta).map((p) => fila(p,
    p.novedades.length ? `${e(p.novedades[0].que)}, ${fecha(p.novedades[0].publicada)}` : p.ultima ? `Sin cambios desde el ${fecha(p.ultima)}` : 'Pendiente de consultar',
    `<button type="button" class="btn btn--linea" data-copiar="${e(p.radicado)}">Copiar radicado</button>`)).join('')}</ul>${botonMas(l.length)}`;
}

const VISTAS = {
  hoy: {
    t: 'Para hoy', n: () => atencion().reduce((s, g) => s + g.l.length, 0),
    html() {
      const g = atencion().filter((x) => x.l.length);
      return panelGestion() + (g.length ? g.map((x) => `<section><h2>${x.t} <span class="cuenta">${x.l.length}</span></h2><ul class="filas">${x.l.map((p) => fila(p, ...x.f(p))).join('')}</ul></section>`).join('') : vacio('Nada pide tu atención hoy.'));
    },
  },
  novedades: {
    t: 'Novedades', n: () => conNovedad().length,
    html() {
      const l = conNovedad().sort((a, b) => b.n.publicada.localeCompare(a.n.publicada));
      if (!l.length) return vacio('Ya revisaste todas las novedades. La próxima revisión de las fuentes es a las 2:00 p. m.');
      return `<div class="barra"><p>Lo que cambió desde tu última visita. Cada novedad abre su fuente oficial.</p><button type="button" class="btn btn--linea" id="todas">Marcar todas como revisadas</button></div>
        <ul class="filas">${l.map(({ p, n }) => fila(p, `<strong>${e(n.que)}</strong>. ${e(n.fuente)}, ${fecha(n.publicada)}`,
          `<a class="btn btn--linea" href="${e(n.url)}" target="_blank" rel="noreferrer">Ver en ${e(n.fuente)}<span class="sr"> (abre otra página)</span></a><button type="button" class="btn btn--linea" data-rev="${n.id}">Marcar revisada<span class="sr">: ${e(p.alias)}</span></button>`)).join('')}</ul>`;
    },
  },
  expedientes: {
    t: 'Expedientes', n: () => accesos().length,
    html() {
      if (!activa('SGDE')) return vacio('Desvinculaste el SGDE. <a href="#/procesos/fuentes">Vincúlalo de nuevo</a> para ver tus accesos.');
      const orden = { vencido: 0, 'por vencer': 1, vigente: 2 };
      const l = accesos().sort((a, b) => orden[a.acceso.estado] - orden[b.acceso.estado] || a.acceso.dias - b.acceso.dias);
      const c = (k) => l.filter((p) => p.acceso.estado === k).length;
      return `<p>${c('vencido')} vencidos, ${c('por vencer')} por vencer y ${c('vigente')} vigentes. El despacho es quien da el acceso; aquí lo organizas.</p>
        <ul class="filas">${l.slice(0, filtro.hasta).map((p) => fila(p,
          `<span class="estado estado--${p.acceso.estado.replace(' ', '-')}">${p.acceso.estado[0].toUpperCase()}${p.acceso.estado.slice(1)}</span> ${p.acceso.dias < 0 ? 'Venció' : 'Vence'} el ${fecha(p.acceso.vence)}`,
          p.acceso.estado === 'vigente' ? `<button type="button" class="btn btn--linea" data-abrir>Abrir expediente<span class="sr">: ${e(p.alias)}</span></button>` : botonAcceso(p))).join('')}</ul>${botonMas(l.length)}`;
    },
  },
  solicitudes: {
    t: 'Solicitudes', n: () => solicitudes().length,
    html: () => `<ul class="filas">${solicitudes().map((p) => fila(p, `<strong>${e(p.solicitud.que)}</strong>, radicada el ${fecha(p.solicitud.radicada)}
      <ol class="etapas">${ETAPAS.map((x, i) => `<li class="${i <= p.solicitud.etapa ? 'hecha' : ''}" ${i === p.solicitud.etapa ? 'aria-current="step"' : ''}>${x}</li>`).join('')}</ol>`)).join('')}</ul>`,
  },
  audiencias: {
    t: 'Audiencias', n: () => audiencias().length,
    html() {
      if (!activa('Correo')) return vacio('Desvinculaste el correo. <a href="#/procesos/fuentes">Vincúlalo de nuevo</a> para ver tus audiencias.');
      const dias = new Map();
      for (const p of audiencias()) { const k = fecha(p.audiencia.cuando, LARGA); dias.set(k, [...(dias.get(k) || []), p]); }
      return [...dias].map(([k, l]) => `<section><h2 class="dia">${k}</h2><ul class="filas">${l.map((p) => fila(p, `<strong>${hora(p.audiencia.cuando)}</strong>. ${e(p.audiencia.tipo)}, ${p.audiencia.medio.toLowerCase()}`, botonCalendario(p))).join('')}</ul></section>`).join('');
    },
  },
  todos: {
    t: 'Todos', n: () => d.procesos.length,
    html: () => `<form class="filtros" id="filtros" role="search"><div><label for="q">Buscar por radicado, despacho o ciudad</label><input id="q" type="search" value="${e(filtro.q)}"></div>
      <div><label for="j">Jurisdicción</label><select id="j">${['', 'Civil', 'Laboral', 'Contencioso'].map((x) => `<option value="${x}" ${x === filtro.j ? 'selected' : ''}>${x || 'Todas'}</option>`).join('')}</select></div></form>
      <div id="lista">${listaTodos()}</div>
      <form class="agregar" id="agregar" novalidate><h2>Agregar un proceso</h2><label for="rad">Número de radicado, 23 dígitos</label><div><input id="rad" inputmode="numeric" maxlength="32" aria-describedby="rad-err"><button class="btn btn--azul">Agregar proceso</button></div><p class="cuadro__error" id="rad-err" role="alert"></p></form>`,
  },
  fuentes: {
    t: 'Fuentes', n: () => null,
    html: () => `<p>Mi Justicia hace una consulta por proceso y espera 3 segundos entre consultas: revisar tus 200 procesos toma unos 10 minutos. Se hace a las 7:00 a. m. y a las 2:00 p. m.</p>
      <ul class="fuentes">${d.conectores.map(filaFuente).join('')}</ul>
      <h2>Lo que Mi Justicia no hace</h2>
      <ul class="lista"><li>No te pide ni guarda contraseñas de otras plataformas.</li><li>No descarga el contenido de los expedientes. Solo lee radicado, despacho, fechas, estado y enlace.</li><li>No muestra procesos con reserva. Tienes ${plural(d.reservados, 'proceso reservado', 'procesos reservados')}: consúltalos directamente en el despacho.</li><li>No calcula términos ni reemplaza la notificación judicial.</li></ul>`,
  },
};

// Enlace al micrositio de cuentas. Si la plataforma pide cuenta: «Configurar cuenta». Si es pública: «Personalizar consulta de información».
const enlaceCuenta = (c, clase = 'btn--linea') => `<a class="btn ${clase}" href="#/cuentas/${e(c.id)}">${c.login ? 'Configurar cuenta' : 'Personalizar consulta de información'}<span class="sr">: ${e(c.nombre)}</span></a>`;

function filaFuente(c) {
  const on = activa(c.id) && !c.futuro, bien = c.estado === 'al día';
  const estado = c.futuro ? ['quieto', 'Fuera del prototipo'] : !on ? ['quieto', 'Desvinculada'] : bien ? ['vigente', 'Al día'] : ['por-vencer', 'Con retraso'];
  const boton = c.futuro ? '' : enlaceCuenta(c) + (on
    ? `<button type="button" class="btn btn--linea" data-desv="${c.id}">Desvincular<span class="sr"> ${e(c.nombre)}</span></button>`
    : `<button type="button" class="btn btn--azul" data-vinc="${c.id}">Vincular<span class="sr"> ${e(c.nombre)}</span></button>`);
  return `<li><div><h2>${e(c.nombre)}</h2><p>${e(c.que)}</p><p class="menor">${e(c.como)}</p></div>
    <div><span class="estado estado--${estado[0]}">${estado[1]}</span>${on ? `<p class="menor">${c.detalle ? e(c.detalle) : `Revisada hoy, ${hora(c.ultima)}`}</p>` : ''}</div>
    <div class="fila__accion">${boton}</div></li>`;
}

function pintar(foco) {
  const cambiaron = new Set(conNovedad().map((x) => x.p.id)).size, hoy = VISTAS.hoy.n();
  const asuntos = hoy ? `${plural(hoy, 'asunto pide', 'asuntos piden')} tu atención` : 'nada pide tu atención hoy';
  raiz.innerHTML = `<div class="ancho hub">
    <header class="hub__cabeza"><h1 tabindex="-1">${cambiaron ? `${plural(cambiaron, 'proceso cambió', 'procesos cambiaron')} y ${asuntos}` : `Revisaste todas las novedades y ${asuntos}`}</h1>
      <p>${e(perfil.nombre)}, ${plural(d.procesos.length, 'proceso', 'procesos')}. Última revisión: ${fecha(d.actualizado)}, ${hora(d.actualizado)}${d.sintetico ? ' Todos los procesos son inventados.' : ''}</p>
      <p><a class="btn btn--linea" href="#/cuentas">Configurar cuentas y consultas</a></p></header>
    <nav class="pestanas" aria-label="Secciones de mis procesos"><ul>${Object.entries(VISTAS).map(([k, v]) => `<li><a href="#/procesos/${k}" ${k === vista ? 'aria-current="page"' : ''}>${v.t}${v.n() === null ? '' : ` <span class="cuenta">${v.n()}</span>`}</a></li>`).join('')}</ul></nav>
    <div class="hub__cuerpo" id="cuerpo">${VISTAS[vista].html()}</div>
    <p class="menor hub__nota">Estos avisos son informativos. No reemplazan la notificación judicial ni modifican términos.</p>
    <dialog id="dialogo" aria-labelledby="dlg-t"></dialog></div>`;
  const pest = $('.pestanas', raiz), act = $('[aria-current]', pest);
  pest.scrollLeft = act.offsetLeft - pest.offsetLeft - 40;
  raiz.onclick = clic;
  const ff = $('#filtros');
  if (ff) {
    ff.addEventListener('submit', (ev) => ev.preventDefault());
    ff.addEventListener('input', () => { filtro = { q: $('#q').value, j: $('#j').value, hasta: PAG }; $('#lista').innerHTML = listaTodos(); });
    $('#agregar').addEventListener('submit', agregar);
  }
  if (foco) ($(foco, raiz) || $('h1', raiz)).focus({ preventScroll: true });
}

function agregar(ev) {
  ev.preventDefault();
  const v = $('#rad').value.replace(/\D/g, '');
  const falla = v.length !== 23 ? `El radicado tiene 23 dígitos y escribiste ${v.length}. Revisa el número.` : d.procesos.some((p) => p.radicado === v) ? 'Ese proceso ya está en tu lista.' : '';
  $('#rad-err').textContent = falla;
  if (falla) { $('#rad').focus(); return; }
  guardado.poner(perfil.id, 'agregados', [v, ...guardado.leer(perfil.id, 'agregados', [])]);
  filtro = { q: '', j: '', hasta: PAG };
  montar(raiz, 'todos').then(() => { anunciar('Proceso agregado'); scrollTo(0, 0); });
}


// ---- Tu gestión: registro de lo que hiciste en cada proceso, para el informe mensual ----
const TIPOS = ['Memorial radicado', 'Audiencia asistida', 'Revisión de estado', 'Solicitud de acceso', 'Reunión con cliente', 'Otra'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dia = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(iso));
let periodo = 'mes';

// La primera vez se siembran gestiones de ejemplo, marcadas como inventadas, para que el panel no arranque vacío.
function gestiones() {
  let l = guardado.leer(perfil.id, 'gestiones', null);
  if (!l) {
    const hoy = dia(d.actualizado), n = Number(hoy.slice(8, 10)), base = d.procesos.filter((p) => !p.id.startsWith('A'));
    l = Array.from({ length: 16 }, (_, i) => {
      const p = base[(i * 37 + (perfil.id === 'abogado2' ? 11 : 3)) % base.length], t = TIPOS[(i * 7 + 2) % 5];
      return { id: `g${i}`, fecha: `${hoy.slice(0, 8)}${String(Math.max(1, n - ((i * 5) % n))).padStart(2, '0')}`, proceso: p.id, alias: p.alias, radicado: p.radicado, despacho: p.despacho, ciudad: p.ciudad, tipo: t, desc: 'Ejemplo inventado', min: [30, 90, 15, 20, 45][TIPOS.indexOf(t)], ejemplo: true };
    });
    guardado.poner(perfil.id, 'gestiones', l);
  }
  return l.sort((a, b) => b.fecha.localeCompare(a.fecha));
}
function rango(k) {
  const hoy = dia(d.actualizado);
  if (k === 'mes') return [`${hoy.slice(0, 8)}01`, hoy];
  const f = new Date(`${hoy}T12:00:00`); f.setDate(f.getDate() - ((f.getDay() + 6) % 7));
  return [f.toISOString().slice(0, 10), hoy];
}
const delPeriodo = (k) => { const [a, b] = rango(k); return gestiones().filter((g) => g.fecha >= a && g.fecha <= b); };
const horas = (l) => (l.reduce((s, g) => s + (Number(g.min) || 0), 0) / 60).toLocaleString('es-CO', { maximumFractionDigits: 1 });
const nombreMes = () => `${MESES[Number(dia(d.actualizado).slice(5, 7)) - 1]} de ${dia(d.actualizado).slice(0, 4)}`;

function panelGestion() {
  const l = delPeriodo(periodo), mes = delPeriodo('mes');
  const porTipo = TIPOS.map((t) => [t, l.filter((g) => g.tipo === t).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...porTipo.map(([, n]) => n));
  return `<section class="gestion" aria-labelledby="gestion-t">
    <div class="gestion__cabeza"><h2 id="gestion-t" tabindex="-1">Tu gestión</h2>
      <div class="segmento" role="group" aria-label="Periodo">${[['semana', 'Esta semana'], ['mes', 'Este mes']].map(([k, t]) => `<button type="button" data-periodo="${k}" aria-pressed="${k === periodo}">${t}</button>`).join('')}</div></div>
    <dl class="gestion__cifras">
      <div><dt>Gestiones</dt><dd>${l.length}</dd></div>
      <div><dt>Procesos distintos</dt><dd>${new Set(l.map((g) => g.proceso)).size}</dd></div>
      <div><dt>Horas registradas</dt><dd>${horas(l)}</dd></div>
    </dl>
    ${porTipo.length ? `<table class="gestion__barras"><caption class="sr">Gestiones por tipo</caption><thead class="sr"><tr><th>Tipo</th><th>Gestiones</th></tr></thead><tbody>${porTipo.map(([t, n]) => `<tr title="${t}: ${plural(n, 'gestión', 'gestiones')}"><th scope="row">${t}</th><td><span class="gestion__barra" style="width:${(n / max) * 100}%"></span><span class="gestion__n">${n}</span></td></tr>`).join('')}</tbody></table>`
      : '<p class="vacio">Aún no registras gestiones en este periodo. Usa «Registrar gestión» en cualquier proceso.</p>'}
    <div class="acciones"><button type="button" class="btn btn--azul" id="descargar">Descargar informe de ${nombreMes()} (Excel)</button>
      <details class="gestion__lista"><summary>Ver las ${plural(mes.length, 'gestión', 'gestiones')} del mes</summary>
        <ul class="filas">${mes.map((g) => `<li class="fila fila--gestion"><div class="fila__quien"><strong>${fecha(`${g.fecha}T12:00:00-05:00`)}</strong><span>${e(g.tipo)}</span></div>
          <div class="fila__que"><div>${e(g.alias)}. ${e(g.desc || '')} ${g.min ? `(${g.min} min)` : ''}</div><p class="menor"><span class="radicado">${e(g.radicado)}</span></p></div>
          <div class="fila__accion"><button type="button" class="btn btn--linea" data-borrar-gestion="${e(g.id)}">Quitar<span class="sr"> gestión de ${e(g.alias)}</span></button></div></li>`).join('')}</ul></details></div>
    <p class="menor">Para el informe mensual de abogados contratistas o funcionarios de la Rama Judicial. Se guarda solo en este navegador. ${mes.some((g) => g.ejemplo) ? 'Las gestiones que dicen «Ejemplo inventado» son de muestra: quítalas antes de entregar el informe.' : ''}</p>
  </section>`;
}

function registrarGestion(p) {
  const hoy = dia(d.actualizado);
  const g = dialogo(`<h2 id="dlg-t">Registrar gestión</h2><p>${e(p.alias)}, <span class="radicado">${e(p.radicado)}</span></p>
    <form id="f-gestion" novalidate>
      <div><label for="g-tipo">Qué hiciste</label><select id="g-tipo">${TIPOS.map((t) => `<option>${t}</option>`).join('')}</select></div>
      <div class="dos"><div><label for="g-fecha">Fecha</label><input id="g-fecha" type="date" value="${hoy}" max="${hoy}" aria-describedby="g-err"></div>
      <div><label for="g-min">Minutos</label><input id="g-min" type="number" min="0" max="600" step="5" value="30" inputmode="numeric"></div></div>
      <div><label for="g-desc">Descripción, opcional</label><textarea id="g-desc" rows="3" maxlength="200" aria-describedby="g-ayuda"></textarea>
      <p class="menor" id="g-ayuda">No escribas nombres de las partes, cédulas ni datos de salud: el informe solo necesita qué hiciste.</p></div>
      <p class="cuadro__error" id="g-err" role="alert"></p>
      <div class="acciones"><button class="btn btn--azul">Añadir a mi informe</button>${CERRAR('Cancelar')}</div></form>`);
  $('#g-tipo').focus();
  $('#f-gestion').onsubmit = (ev) => {
    ev.preventDefault();
    const f = $('#g-fecha').value, min = Math.round(Number($('#g-min').value) || 0);
    const falla = !/^\d{4}-\d{2}-\d{2}$/.test(f) ? 'Escribe la fecha.' : f > hoy ? 'La fecha no puede ser futura.' : min < 0 || min > 600 ? 'Los minutos van de 0 a 600.' : '';
    $('#g-err').textContent = falla;
    if (falla) { (f && f <= hoy ? $('#g-min') : $('#g-fecha')).focus(); return; }
    const nueva = { id: `g${Date.now()}`, fecha: f, proceso: p.id, alias: p.alias, radicado: p.radicado, despacho: p.despacho, ciudad: p.ciudad, tipo: $('#g-tipo').value, desc: $('#g-desc').value.trim(), min };
    guardado.poner(perfil.id, 'gestiones', [nueva, ...gestiones()]);
    g.close(); const y = scrollY; pintar(`[data-gestion="${p.id}"]`); scrollTo(0, y); anunciar('Gestión añadida a tu informe');
  };
}

async function descargar() {
  const { libro } = await import('../excel.js');
  const l = delPeriodo('mes').slice().reverse(), mes = nombreMes();
  const porTipo = TIPOS.map((t) => { const x = l.filter((g) => g.tipo === t); return [t, x.length, Number(horas(x).replace(',', '.'))]; }).filter(([, n]) => n);
  const resumen = [
    ['Informe mensual de gestión de procesos'], [],
    ['Nombre', perfil.nombre], ['Rol', 'Abogado o funcionario que sigue o gestiona los procesos'], ['Periodo', mes], ['Generado', `${fecha(new Date().toISOString(), { day: 'numeric', month: 'long', year: 'numeric' })}, con Mi Justicia (prototipo)`], [],
    ['Gestiones', l.length], ['Procesos distintos', new Set(l.map((g) => g.proceso)).size], ['Horas registradas', Number(horas(l).replace(',', '.'))], [],
    ['Tipo de gestión', 'Gestiones', 'Horas'], ...porTipo, [],
    [d.sintetico ? 'Datos de prueba: los procesos y las gestiones de ejemplo son inventados.' : 'Registro personal del abogado o funcionario. No reemplaza los registros oficiales del despacho.'],
  ];
  const detalle = [['Fecha', 'Caso', 'Radicado', 'Despacho', 'Ciudad', 'Tipo', 'Descripción', 'Minutos'], ...l.map((g) => [g.fecha, g.alias, g.radicado, g.despacho, g.ciudad, g.tipo, g.desc, Number(g.min) || 0])];
  const blob = libro([
    { nombre: 'Resumen', filas: resumen, anchos: [34, 48, 10], estilos: { 0: 2, 2: 1, 3: 1, 4: 1, 5: 1, 7: 1, 8: 1, 9: 1, 11: 1 } },
    { nombre: 'Gestiones', filas: detalle, anchos: [12, 14, 26, 44, 16, 22, 44, 10], estilos: { 0: 1 } },
  ]);
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `informe-gestion-${dia(d.actualizado).slice(0, 7)}-${perfil.id}.xlsx` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  anunciar(`Informe de ${mes} descargado`);
}

// ---- Acciones ----
function dialogo(html) { const g = $('#dialogo'); g.innerHTML = html; g.showModal(); return g; }
const CERRAR = (t) => `<button type="button" class="btn btn--linea" data-cerrar>${t}</button>`;

function clic(ev) {
  const b = ev.target.closest('button');
  if (!b) return;
  const { rev, pedir, desv, vinc, ics, copiar: cp } = b.dataset, y = scrollY;
  if ('cerrar' in b.dataset) $('#dialogo').close();
  else if (rev) {
    const sig = b.closest('li').nextElementSibling?.querySelector('[data-rev]')?.dataset.rev;
    revisadas.add(rev); guardado.poner(perfil.id, 'revisadas', [...revisadas]);
    pintar(sig ? `[data-rev="${sig}"]` : 'h1'); scrollTo(0, y); anunciar('Novedad revisada');
  } else if (b.id === 'todas') {
    const antes = [...revisadas];
    conNovedad().forEach(({ n }) => revisadas.add(n.id)); guardado.poner(perfil.id, 'revisadas', [...revisadas]);
    pintar();
    $('#cuerpo').insertAdjacentHTML('beforeend', '<button type="button" class="btn btn--linea">Deshacer</button>');
    const u = $('#cuerpo').lastElementChild;
    u.onclick = () => { revisadas = new Set(antes); guardado.poner(perfil.id, 'revisadas', antes); pintar('h1'); };
    u.focus();
  } else if (b.id === 'mas') {
    const n = filtro.hasta; filtro.hasta += PAG; pintar(); scrollTo(0, y);
    $$('.fila', raiz)[n]?.querySelector('button, a')?.focus({ preventScroll: true });
  } else if (cp) {
    copiar(cp, 'Radicado copiado').then((ok) => { if (ok) { b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar radicado'; }, 1800); } });
  } else if ('abrir' in b.dataset) {
    dialogo(`<h2 id="dlg-t">Abrir expediente</h2><p>En producción, este botón abre en el SGDE el enlace que el despacho te compartió. En el prototipo los expedientes no existen.</p><div class="acciones">${CERRAR('Cerrar')}</div>`);
  } else if (pedir) pedirAcceso(d.procesos.find((x) => x.id === pedir));
  else if (desv) desvincular(d.conectores.find((x) => x.id === desv));
  else if (vinc) vincular(d.conectores.find((x) => x.id === vinc));
  else if (ics) calendario(d.procesos.find((x) => x.id === ics));
  else if (b.dataset.gestion) registrarGestion(d.procesos.find((x) => x.id === b.dataset.gestion));
  else if (b.dataset.periodo) { periodo = b.dataset.periodo; pintar(`[data-periodo="${periodo}"]`); scrollTo(0, y); }
  else if (b.id === 'descargar') descargar();
  else if (b.dataset.borrarGestion) { guardado.poner(perfil.id, 'gestiones', gestiones().filter((g) => g.id !== b.dataset.borrarGestion)); pintar('#gestion-t'); scrollTo(0, y); $('.gestion__lista', raiz).open = true; anunciar('Gestión quitada'); }
}

function pedirAcceso(p) {
  const texto = `Señores\n${p.despacho} (${p.ciudad})\n\nAsunto: solicitud de acceso al expediente electrónico\nRadicado: ${p.radicado}\n\nSolicito que se comparta de nuevo el enlace de consulta del expediente a mi correo inscrito en el Registro Nacional de Abogados (${perfil.correo}). El enlace anterior ${p.acceso.dias < 0 ? 'venció' : 'vence'} el ${fecha(p.acceso.vence, { day: 'numeric', month: 'long', year: 'numeric' })}.\n\nGracias.`;
  const g = dialogo(`<h2 id="dlg-t">Pedir acceso de nuevo</h2><p>Revisa el texto, cópialo y envíalo al correo del despacho. Mi Justicia no lo envía por ti.</p>
    <div><label for="txt">Solicitud</label><textarea id="txt" rows="11">${e(texto)}</textarea></div>
    <div class="acciones"><button type="button" class="btn btn--azul" id="cp-sol">Copiar solicitud</button><button type="button" class="btn btn--linea" id="ya">Ya la envié</button>${CERRAR('Cancelar')}</div>`);
  $('#cp-sol').onclick = () => copiar($('#txt').value, 'Solicitud copiada').then((ok) => { if (ok) $('#cp-sol').textContent = 'Solicitud copiada'; });
  $('#ya').onclick = () => {
    p.acceso.pedido = d.actualizado;
    guardado.poner(perfil.id, 'pedidos', { ...guardado.leer(perfil.id, 'pedidos', {}), [p.id]: d.actualizado });
    g.close(); pintar('h1'); anunciar('Acceso marcado como pedido');
  };
}

function desvincular(c) {
  dialogo(`<h2 id="dlg-t">Desvincular ${e(c.nombre)}</h2><p>Mi Justicia deja de consultar esta fuente y oculta lo que venía de ahí. Puedes vincularla de nuevo cuando quieras.</p>
    <p>${c.login ? '¿Prefieres cambiar la cuenta o los permisos en vez de desvincular?' : '¿Prefieres cambiar qué procesos se consultan, cuándo y con qué pasos?'}</p>
    <div class="acciones"><button type="button" class="btn btn--rojo" id="si">Desvincular</button>${enlaceCuenta(c, 'btn--azul')}${CERRAR('Cancelar')}</div>`);
  $('#si').onclick = () => cambiar(c.id, true);
}

function vincular(c) {
  dialogo(`<h2 id="dlg-t">Vincular ${e(c.nombre)}</h2>
    <p>${c.login ? 'En producción te llevamos a la página de esa plataforma para que inicies sesión allá y autorices. Mi Justicia nunca ve tu contraseña.' : 'Es de consulta pública: no necesitas iniciar sesión.'}</p>
    <div><h3>Qué va a leer</h3><ul class="lista">${c.lee.map((x) => `<li>${e(x)}</li>`).join('')}</ul></div>
    <label class="acepto"><input type="checkbox" id="acepto"> Autorizo esta consulta sobre mis procesos. La puedo retirar cuando quiera.</label>
    <p class="cuadro__error" role="alert" id="ac-err"></p>
    <div class="acciones"><button type="button" class="btn btn--azul" id="si">Vincular</button>${CERRAR('Cancelar')}</div>`);
  $('#si').onclick = () => {
    if (!$('#acepto').checked) { $('#ac-err').textContent = 'Marca la autorización para vincular.'; $('#acepto').focus(); return; }
    cambiar(c.id, false);
  };
}

function cambiar(id, quitar) {
  if (quitar) desvinculadas.add(id); else desvinculadas.delete(id);
  guardado.poner(perfil.id, 'desvinculadas', [...desvinculadas]);
  $('#dialogo').close(); pintar('h1'); anunciar(quitar ? 'Fuente desvinculada' : 'Fuente vinculada');
}

function calendario(p) {
  const f = (x) => new Date(x).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const esc = (x) => x.replace(/([,;\\])/g, '\\$1');
  const ini = p.audiencia.cuando, fin = new Date(new Date(ini).getTime() + 36e5);
  const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MemeCorp//Mi Justicia//ES', 'BEGIN:VEVENT', `UID:${p.id}@mi-justicia.test`, `DTSTAMP:${f(d.actualizado)}`, `DTSTART:${f(ini)}`, `DTEND:${f(fin)}`,
    `SUMMARY:${esc(`${p.audiencia.tipo}: ${p.alias}`)}`, `DESCRIPTION:${esc(`Radicado ${p.radicado}. Confirma la fecha y la hora en la citación oficial.`)}`, `LOCATION:${esc(p.despacho)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([t], { type: 'text/calendar' })), download: `audiencia-${p.id}.ics` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); anunciar('Audiencia descargada para tu calendario');
}
