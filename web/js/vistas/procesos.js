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
const fila = (p, texto, accion = '') => `<li class="fila">
  <div class="fila__quien"><strong>${e(p.alias)}</strong><span>${e(p.clase)}</span></div>
  <div class="fila__que"><div>${texto}</div><p class="menor">${e(p.despacho)}${p.ciudad ? `, ${e(p.ciudad)}` : ''}<br><span class="radicado">${e(p.radicado)}</span></p></div>
  <div class="fila__accion">${accion}</div></li>`;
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
      return g.length ? g.map((x) => `<section><h2>${x.t} <span class="cuenta">${x.l.length}</span></h2><ul class="filas">${x.l.map((p) => fila(p, ...x.f(p))).join('')}</ul></section>`).join('') : vacio('Nada pide tu atención hoy.');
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
    html: () => `<p>El hub hace una consulta por proceso y espera 3 segundos entre consultas: revisar tus 200 procesos toma unos 10 minutos. Se hace a las 7:00 a. m. y a las 2:00 p. m.</p>
      <ul class="fuentes">${d.conectores.map(filaFuente).join('')}</ul>
      <h2>Lo que el hub no hace</h2>
      <ul class="lista"><li>No te pide ni guarda contraseñas de otras plataformas.</li><li>No descarga el contenido de los expedientes. Solo lee radicado, despacho, fechas, estado y enlace.</li><li>No muestra procesos con reserva. Tienes ${plural(d.reservados, 'proceso reservado', 'procesos reservados')}: consúltalos directamente en el despacho.</li><li>No calcula términos ni reemplaza la notificación judicial.</li></ul>`,
  },
};

function filaFuente(c) {
  const on = activa(c.id) && !c.futuro, bien = c.estado === 'al día';
  const estado = c.futuro ? ['quieto', 'Fuera del prototipo'] : !on ? ['quieto', 'Desvinculada'] : bien ? ['vigente', 'Al día'] : ['por-vencer', 'Con retraso'];
  const boton = c.futuro ? '' : on
    ? `<button type="button" class="btn btn--linea" data-desv="${c.id}">Desvincular<span class="sr"> ${e(c.nombre)}</span></button>`
    : `<button type="button" class="btn btn--azul" data-vinc="${c.id}">Vincular<span class="sr"> ${e(c.nombre)}</span></button>`;
  return `<li><div><h2>${e(c.nombre)}</h2><p>${e(c.que)}</p><p class="menor">${e(c.como)}</p></div>
    <div><span class="estado estado--${estado[0]}">${estado[1]}</span>${on ? `<p class="menor">${c.detalle ? e(c.detalle) : `Revisada hoy, ${hora(c.ultima)}`}</p>` : ''}</div>
    <div class="fila__accion">${boton}</div></li>`;
}

function pintar(foco) {
  const cambiaron = new Set(conNovedad().map((x) => x.p.id)).size, hoy = VISTAS.hoy.n();
  const asuntos = hoy ? `${plural(hoy, 'asunto pide', 'asuntos piden')} tu atención` : 'nada pide tu atención hoy';
  raiz.innerHTML = `<div class="ancho hub">
    <header class="hub__cabeza"><h1 tabindex="-1">${cambiaron ? `${plural(cambiaron, 'proceso cambió', 'procesos cambiaron')} y ${asuntos}` : `Revisaste todas las novedades y ${asuntos}`}</h1>
      <p>${e(perfil.nombre)}, ${plural(d.procesos.length, 'proceso', 'procesos')}. Última revisión: ${fecha(d.actualizado)}, ${hora(d.actualizado)}${d.sintetico ? ' Todos los procesos son inventados.' : ''}</p></header>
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
}

function pedirAcceso(p) {
  const texto = `Señores\n${p.despacho} (${p.ciudad})\n\nAsunto: solicitud de acceso al expediente electrónico\nRadicado: ${p.radicado}\n\nSolicito que se comparta de nuevo el enlace de consulta del expediente a mi correo inscrito en el Registro Nacional de Abogados (${perfil.correo}). El enlace anterior ${p.acceso.dias < 0 ? 'venció' : 'vence'} el ${fecha(p.acceso.vence, { day: 'numeric', month: 'long', year: 'numeric' })}.\n\nGracias.`;
  const g = dialogo(`<h2 id="dlg-t">Pedir acceso de nuevo</h2><p>Revisa el texto, cópialo y envíalo al correo del despacho. El hub no lo envía por ti.</p>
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
  dialogo(`<h2 id="dlg-t">Desvincular ${e(c.nombre)}</h2><p>El hub deja de consultar esta fuente y oculta lo que venía de ahí. Puedes vincularla de nuevo cuando quieras.</p>
    <div class="acciones"><button type="button" class="btn btn--rojo" id="si">Desvincular</button>${CERRAR('Cancelar')}</div>`);
  $('#si').onclick = () => cambiar(c.id, true);
}

function vincular(c) {
  dialogo(`<h2 id="dlg-t">Vincular ${e(c.nombre)}</h2>
    <p>${c.login ? 'En producción te llevamos a la página de esa plataforma para que inicies sesión allá y autorices. El hub nunca ve tu contraseña.' : 'Es de consulta pública: no necesitas iniciar sesión.'}</p>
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
  const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MemeCorp//Hub Justicia//ES', 'BEGIN:VEVENT', `UID:${p.id}@hub-justicia.test`, `DTSTAMP:${f(d.actualizado)}`, `DTSTART:${f(ini)}`, `DTEND:${f(fin)}`,
    `SUMMARY:${esc(`${p.audiencia.tipo}: ${p.alias}`)}`, `DESCRIPTION:${esc(`Radicado ${p.radicado}. Confirma la fecha y la hora en la citación oficial.`)}`, `LOCATION:${esc(p.despacho)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([t], { type: 'text/calendar' })), download: `audiencia-${p.id}.ics` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); anunciar('Audiencia descargada para tu calendario');
}
