// Micrositio de cuentas y consultas. Todo es simulado.
// Plataformas con cuenta: se autoriza en la página oficial y Mi Justicia nunca ve la contraseña.
// Plataformas públicas: se personalizan los pasos que sigue el agente y los datos que escribe en cada formulario.
import { $, $$, e, fecha, plural, anunciar } from '../util.js';
import { sesion, tablero, guardado } from '../servicio.js';

export const titulo = 'Cuentas y consultas';

const DATOS = { '': 'Ningún dato', radicado: 'Radicado, 23 dígitos', despacho: 'Código del despacho, 12 primeros dígitos', fijacion: 'Fecha de fijación en estado', anio: 'Año y número del proceso', correo: 'Correo inscrito en el Registro Nacional de Abogados' };

const PASOS = {
  CPNU: [
    { texto: 'Abrir la consulta de procesos por número de radicación', campo: '', dato: '' },
    { texto: 'Escribir el número del proceso', campo: 'Número de radicación', dato: 'radicado', fijo: true },
    { texto: 'Elegir «Todos los procesos»', campo: 'Tipo de consulta', dato: '' },
    { texto: 'Abrir el proceso del despacho que corresponde', campo: 'Resultados', dato: 'despacho' },
    { texto: 'Leer la pestaña «Actuaciones»: fecha de registro, actuación y anotación', campo: 'Actuaciones', dato: '' },
    { texto: 'Avisar solo lo nuevo, según la fecha de registro', campo: '', dato: '', fijo: true },
  ],
  Publicaciones: [
    { texto: 'Tomar de la CPNU la fecha de «Fijación estado»', campo: '', dato: 'fijacion' },
    { texto: 'Buscar el despacho con los 12 primeros dígitos del radicado', campo: 'Despacho', dato: 'despacho', fijo: true },
    { texto: 'Filtrar por departamento, entidad, especialidad y fecha', campo: 'Fecha inicial y final', dato: 'fijacion' },
    { texto: 'Abrir el detalle de la publicación de ese día', campo: 'Ver detalle', dato: '' },
    { texto: 'Buscar el PDF del proceso por los 23 dígitos o por año y número', campo: 'Lista de archivos', dato: 'anio' },
    { texto: 'Si no aparece, enlazar el estado y avisar «no encontramos el auto»', campo: '', dato: '', fijo: true },
  ],
};
const CORREO = ['@cendoj.ramajudicial.gov.co', '@ramajudicial.gov.co', '@consejodeestado.gov.co'];

let raiz, perfil, d, actual, desvinculadas, cuentas, consultas, flujo;

export async function montar(main, sub) {
  raiz = main; perfil = sesion.actual;
  if (perfil?.tipo !== 'abogado') {
    main.innerHTML = `<div class="ancho ancho--lectura pagina"><h1 tabindex="-1">Cuentas y consultas</h1>
      <p>Esta sección es para quien litiga. Entra con una cuenta de prueba de abogado.</p><p><a class="btn btn--azul" href="#/entrar">Elegir cuenta</a></p></div>`;
    return;
  }
  d = await tablero(perfil.id);
  desvinculadas = new Set(guardado.leer(perfil.id, 'desvinculadas', []));
  cuentas = guardado.leer(perfil.id, 'cuentas', {});
  consultas = guardado.leer(perfil.id, 'consultas', {});
  actual = d.conectores.find((c) => c.id === sub) || d.conectores[0];
  flujo = null;
  pintar();
}

const vinculada = (c) => !c.futuro && !desvinculadas.has(c.id);
const etiqueta = (c) => (c.futuro ? ['quieto', 'Fuera del prototipo'] : vinculada(c) ? ['vigente', c.login ? 'Vinculada' : 'Consultando'] : ['quieto', 'Desvinculada']);
const guardar = () => { guardado.poner(perfil.id, 'desvinculadas', [...desvinculadas]); guardado.poner(perfil.id, 'cuentas', cuentas); guardado.poner(perfil.id, 'consultas', consultas); };

function pintar(foco) {
  raiz.innerHTML = `<div class="ancho cuentas">
    <p class="menor"><a href="#/procesos/fuentes">Volver a Mis procesos al día</a></p>
    <h1 tabindex="-1">Cuentas y consultas</h1>
    <p class="entrada">${e(perfil.nombre)}. Aquí conectas las plataformas que piden cuenta y ajustas cómo se consultan las públicas.</p>
    <p class="aviso-simulado">Simulación. No hay cuentas reales y Mi Justicia no pide ninguna contraseña.</p>
    <div class="cuentas__marco">
      <nav aria-label="Plataformas"><ul class="plataformas">${d.conectores.map((c) => { const [k, t] = etiqueta(c); return `<li><a href="#/cuentas/${e(c.id)}" ${c.id === actual.id ? 'aria-current="page"' : ''}><strong>${e(c.nombre)}</strong><span>${c.futuro ? 'No incluida' : c.login ? 'Pide cuenta' : 'Pública'}</span><span class="estado estado--${k}">${t}</span></a></li>`; }).join('')}</ul></nav>
      <section class="panel" aria-labelledby="panel-t">${actual.futuro ? panelFuturo() : actual.login ? panelCuenta() : panelConsulta()}</section>
    </div></div>`;
  raiz.onclick = clic;
  raiz.onsubmit = (ev) => { ev.preventDefault(); enviar(ev.target); };
  if (foco) ($(foco, raiz) || $('h1', raiz)).focus({ preventScroll: true });
}

// ---- Plataformas que piden cuenta ----
function panelCuenta() {
  const c = actual, cu = cuentas[c.id] || {};
  const cabeza = `<h2 id="panel-t" tabindex="-1">${e(c.nombre)}</h2><p>${e(c.que)}</p>`;
  if (flujo) return cabeza + pasoFlujo();
  if (!vinculada(c)) {
    return `${cabeza}<p>No está vinculada. Mi Justicia no consulta esta plataforma.</p>
      <ol class="pasos"><li>Abres la página oficial de ${e(c.nombre)} y entras con tu usuario allá.</li><li>Eliges qué puede leer Mi Justicia. Solo lectura.</li><li>Vuelves aquí con la cuenta vinculada.</li></ol>
      <div class="acciones"><button type="button" class="btn btn--azul" data-flujo="1">Vincular cuenta</button></div>`;
  }
  const permisos = cu.permisos || c.lee;
  return `${cabeza}<dl class="ficha">
      <div><dt>Cuenta</dt><dd>${e(cu.usuario || perfil.correo)}</dd></div>
      <div><dt>Vinculada desde</dt><dd>${fecha(cu.desde || d.actualizado, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
      <div><dt>Puede leer</dt><dd><ul class="lista">${permisos.map((x) => `<li>${e(x)}</li>`).join('')}</ul></dd></div>
      ${c.id === 'Correo' ? `<div><dt>Solo mensajes de</dt><dd>${CORREO.map(e).join('<br>')}</dd></div>` : ''}
    </dl>
    <div class="acciones"><button type="button" class="btn btn--linea" data-flujo="2">Cambiar permisos</button><button type="button" class="btn btn--linea" data-flujo="1">Cambiar de cuenta</button><button type="button" class="btn btn--rojo" data-quitar>Desvincular</button></div>`;
}

function pasoFlujo() {
  const c = actual, cu = cuentas[c.id] || {};
  const pasos = ['Entrar en la página oficial', 'Elegir permisos', 'Listo'];
  const barra = `<ol class="etapas">${pasos.map((x, i) => `<li class="${i < flujo ? 'hecha' : ''}" ${i + 1 === flujo ? 'aria-current="step"' : ''}>${x}</li>`).join('')}</ol>`;
  if (flujo === 1) {
    return `${barra}<form id="f-entrar" novalidate>
      ${c.id === 'Correo' ? `<fieldset><legend>Proveedor del correo</legend>${['Correo institucional', 'Gmail', 'Outlook'].map((x, i) => `<label class="eleccion"><input type="radio" name="prov" value="${x}" ${i === 0 ? 'checked' : ''}> ${x}</label>`).join('')}</fieldset>` : ''}
      <div class="simulada" role="group" aria-labelledby="sim-t">
        <p class="simulada__barra" id="sim-t">Página oficial de ${e(c.nombre)} · simulación</p>
        <div><label for="usuario">Usuario o correo registrado</label><input id="usuario" type="email" autocomplete="off" value="${e(cu.usuario || perfil.correo)}" aria-describedby="usu-err"></div>
        <p class="menor">La contraseña se escribe solo en la página oficial. Esta simulación no tiene campo de contraseña.</p>
        <p class="cuadro__error" id="usu-err" role="alert"></p>
      </div>
      <div class="acciones"><button class="btn btn--azul">Entrar en ${e(c.nombre)}</button><button type="button" class="btn btn--linea" data-flujo="0">Cancelar</button></div></form>`;
  }
  if (flujo === 2) {
    const marcados = new Set(cu.permisos || c.lee);
    return `${barra}<form id="f-permisos" novalidate><fieldset><legend>Qué puede leer Mi Justicia en ${e(c.nombre)}</legend>
      ${c.lee.map((x, i) => `<label class="eleccion"><input type="checkbox" name="perm" value="${i}" ${marcados.has(x) ? 'checked' : ''}> ${e(x)}</label>`).join('')}</fieldset>
      <p class="menor">Solo lectura. Mi Justicia no radica, no envía ni borra nada. Puedes retirar el permiso cuando quieras.</p>
      <p class="cuadro__error" id="perm-err" role="alert"></p>
      <div class="acciones"><button class="btn btn--azul">Autorizar</button><button type="button" class="btn btn--linea" data-flujo="0">Cancelar</button></div></form>`;
  }
  return `${barra}<p class="resultado-ok" role="status">${e(c.nombre)} quedó vinculada.</p>
    <div class="acciones"><a class="btn btn--azul" href="#/procesos">Ver mis procesos</a><button type="button" class="btn btn--linea" data-flujo="0">Ver la cuenta</button></div>`;
}

function panelFuturo() {
  return `<h2 id="panel-t" tabindex="-1">${e(actual.nombre)}</h2><p>${e(actual.que)}</p><p>${e(actual.como)}</p>
    <p class="menor">Cuando la Rama Judicial lo habilite, se vinculará igual que las demás: con autorización en la página oficial y sin contraseñas en Mi Justicia.</p>`;
}

// ---- Plataformas públicas: personalizar la consulta ----
function config(id) {
  const c = consultas[id] || {};
  return { modo: c.modo || 'todos', radicados: c.radicados || '', horas: c.horas || ['7', '14'], pausa: c.pausa || '3', falla: c.falla || 'reintentar', pasos: (c.pasos || PASOS[id]).map((p) => ({ activo: true, ...p })) };
}

function panelConsulta() {
  const c = actual, k = config(c.id), mios = d.procesos.filter((p) => p.fuente === c.id || c.id === 'Publicaciones').length;
  return `<h2 id="panel-t" tabindex="-1">Personalizar consulta de información: ${e(c.nombre)}</h2>
    <p>${e(c.como)} No pide cuenta. Aquí decides qué procesos consulta el agente, cuándo, y qué pasos sigue en la página.</p>
    <form id="f-consulta" novalidate>
      <fieldset><legend>Qué procesos consultar</legend>
        <label class="eleccion"><input type="radio" name="modo" value="todos" ${k.modo === 'todos' ? 'checked' : ''}> Todos mis procesos de esta fuente (${mios})</label>
        <label class="eleccion"><input type="radio" name="modo" value="lista" ${k.modo === 'lista' ? 'checked' : ''}> Solo estos radicados</label>
        <label for="radicados">Un radicado de 23 dígitos por línea</label>
        <textarea id="radicados" rows="4" inputmode="numeric" aria-describedby="rad-err">${e(k.radicados)}</textarea>
        <p class="cuadro__error" id="rad-err" role="alert"></p>
      </fieldset>
      <fieldset><legend>Cuándo consultar</legend>
        ${[['7', '7:00 a. m.'], ['14', '2:00 p. m.'], ['18', '6:00 p. m.']].map(([v, t]) => `<label class="eleccion"><input type="checkbox" name="hora" value="${v}" ${k.horas.includes(v) ? 'checked' : ''}> ${t}</label>`).join('')}
        <div class="dos"><div><label for="pausa">Pausa entre consultas</label><select id="pausa">${['3', '5', '10'].map((v) => `<option value="${v}" ${k.pausa === v ? 'selected' : ''}>${v} segundos</option>`).join('')}</select></div>
        <div><label for="falla">Si la fuente no responde</label><select id="falla"><option value="reintentar" ${k.falla === 'reintentar' ? 'selected' : ''}>Reintentar en una hora y avisarme</option><option value="avisar" ${k.falla === 'avisar' ? 'selected' : ''}>Solo avisarme</option></select></div></div>
        <p class="menor">La pausa mínima es de 3 segundos para no cargar los sistemas judiciales.</p>
      </fieldset>
      <fieldset><legend>Pasos que sigue el agente en la página</legend>
        <p class="menor">Para cada paso: qué hace, en qué campo de la página y qué dato del proceso escribe. Los pasos con candado no se pueden apagar.</p>
        <ol class="pasos-agente">${k.pasos.map(filaPaso).join('')}</ol>
        <div class="acciones"><button type="button" class="btn btn--linea" data-agregar-paso>Agregar paso</button></div>
      </fieldset>
      <p class="cuadro__error" id="con-err" role="alert"></p>
      <div class="acciones"><button class="btn btn--azul">Guardar configuración</button><button type="button" class="btn btn--linea" data-probar>Probar con un proceso</button><button type="button" class="btn btn--linea" data-restaurar>Volver a los pasos iniciales</button></div>
    </form>
    <div id="prueba" aria-live="polite"></div>`;
}

const filaPaso = (p, i, l) => `<li class="paso-agente ${p.activo ? '' : 'apagado'}" data-i="${i}">
  <div class="paso-agente__campos">
    <div><label for="pt-${i}">Qué hace</label><input id="pt-${i}" data-k="texto" value="${e(p.texto)}"></div>
    <div><label for="pc-${i}">Campo en la página</label><input id="pc-${i}" data-k="campo" value="${e(p.campo)}" placeholder="Opcional"></div>
    <div><label for="pd-${i}">Dato que escribe</label><select id="pd-${i}" data-k="dato">${Object.entries(DATOS).map(([v, t]) => `<option value="${v}" ${p.dato === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
  </div>
  <div class="paso-agente__acciones">
    ${p.fijo ? '<span class="estado estado--quieto">Obligatorio</span>' : `<label class="eleccion"><input type="checkbox" data-k="activo" ${p.activo ? 'checked' : ''}> Activo</label>`}
    <button type="button" class="btn btn--linea" data-mover="-1" ${i === 0 ? 'disabled' : ''}>Subir<span class="sr"> paso ${i + 1}</span></button>
    <button type="button" class="btn btn--linea" data-mover="1" ${i === l.length - 1 ? 'disabled' : ''}>Bajar<span class="sr"> paso ${i + 1}</span></button>
    ${p.fijo ? '' : `<button type="button" class="btn btn--linea" data-quitar-paso>Quitar<span class="sr"> paso ${i + 1}</span></button>`}
  </div></li>`;

// Lee del formulario lo que está en pantalla, sin guardarlo.
function leerConsulta() {
  const k = config(actual.id);
  const pasos = $$('.paso-agente', raiz).map((li) => {
    const i = Number(li.dataset.i), base = k.pasos[i] || {};
    const v = (s) => li.querySelector(`[data-k="${s}"]`);
    return { ...base, texto: v('texto').value.trim(), campo: v('campo').value.trim(), dato: v('dato').value, activo: base.fijo ? true : v('activo').checked };
  });
  return { modo: $('[name="modo"]:checked', raiz).value, radicados: $('#radicados').value, horas: $$('[name="hora"]:checked', raiz).map((x) => x.value), pausa: $('#pausa').value, falla: $('#falla').value, pasos };
}

function validar(k) {
  const lineas = k.radicados.split(/\n/).map((x) => x.replace(/\D/g, '')).filter(Boolean);
  const malas = lineas.filter((x) => x.length !== 23).length;
  $('#rad-err').textContent = k.modo === 'lista' && !lineas.length ? 'Escribe al menos un radicado o elige «Todos mis procesos».' : malas ? `${plural(malas, 'línea no tiene', 'líneas no tienen')} 23 dígitos. Revisa los números.` : '';
  $('#con-err').textContent = !k.horas.length ? 'Elige al menos una hora de consulta.' : k.pasos.some((p) => !p.texto) ? 'Hay un paso sin descripción.' : '';
  const err = $('#rad-err').textContent ? '#radicados' : $('#con-err').textContent ? (k.horas.length ? '.paso-agente input[data-k="texto"]' : '[name="hora"]') : '';
  if (err) $(err, raiz)?.focus();
  return !err;
}

function probar() {
  const k = leerConsulta();
  if (!validar(k)) return;
  // Con «Solo estos radicados», la prueba usa el primero de la lista.
  const propio = k.modo === 'lista' ? k.radicados.split(/\n/).map((x) => x.replace(/\D/g, '')).find(Boolean) : '';
  const p = (propio && (d.procesos.find((x) => x.radicado === propio) || { alias: 'el radicado de tu lista', radicado: propio, novedades: [] })) || d.procesos.find((x) => x.fuente === actual.id) || d.procesos[0];
  const valor = { '': '', radicado: p.radicado, despacho: p.radicado.slice(0, 12), fijacion: fecha(d.actualizado, { day: '2-digit', month: '2-digit', year: 'numeric' }), anio: `${p.radicado.slice(12, 16)}-${p.radicado.slice(16, 21)}`, correo: perfil.correo };
  const activos = k.pasos.filter((x) => x.activo);
  $('#prueba').innerHTML = `<h3>Prueba simulada con ${e(p.alias)}</h3>
    <ol class="registro">${activos.map((x, i) => `<li><span class="estado estado--vigente">Hecho</span> <strong>${e(x.texto)}</strong>${x.campo ? `. Campo «${e(x.campo)}»` : ''}${x.dato ? `: <span class="radicado">${e(valor[x.dato])}</span>` : ''}<span class="menor"> · ${i * Number(k.pausa)} s</span></li>`).join('')}</ol>
    <p>${plural(activos.length, 'paso', 'pasos')} en ${activos.length * Number(k.pausa)} segundos. ${p.novedades.length ? `Encontró una novedad: ${e(p.novedades[0].que)}.` : 'No encontró novedades.'} En el prototipo no se consulta la página real.</p>`;
  $('#prueba h3').setAttribute('tabindex', '-1'); $('#prueba h3').focus();
}

// ---- Eventos ----
function clic(ev) {
  const b = ev.target.closest('button');
  if (!b) return;
  const ds = b.dataset;
  if (ds.flujo !== undefined) { flujo = Number(ds.flujo) || null; pintar('#panel-t'); return; }
  if ('quitar' in ds) { desvinculadas.add(actual.id); guardar(); pintar('#panel-t'); anunciar(`${actual.nombre} desvinculada`); return; }
  if ('probar' in ds) { probar(); return; }
  if ('restaurar' in ds) { delete consultas[actual.id]; guardar(); pintar('#panel-t'); anunciar('Pasos iniciales restaurados'); return; }
  if ('agregarPaso' in ds || ds.mover || 'quitarPaso' in ds) {
    const k = leerConsulta(), i = Number(b.closest('.paso-agente')?.dataset.i);
    if ('agregarPaso' in ds) k.pasos.push({ texto: 'Nuevo paso', campo: '', dato: '', activo: true });
    else if (ds.mover) { const j = i + Number(ds.mover); [k.pasos[i], k.pasos[j]] = [k.pasos[j], k.pasos[i]]; }
    else k.pasos.splice(i, 1);
    // Cambia la pantalla sin guardar todavía.
    consultas[actual.id] = { ...consultas[actual.id], ...k, borrador: true };
    const focoI = 'agregarPaso' in ds ? k.pasos.length - 1 : ds.mover ? i + Number(ds.mover) : Math.max(0, i - 1);
    pintar(`#pt-${focoI}`);
  }
}

function enviar(f) {
  const c = actual;
  if (f.id === 'f-entrar') {
    const u = $('#usuario').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u)) { $('#usu-err').textContent = 'Escribe un correo válido, por ejemplo nombre@ejemplo.test.'; $('#usuario').focus(); return; }
    cuentas[c.id] = { ...cuentas[c.id], usuario: u, proveedor: $('[name="prov"]:checked', f)?.value };
    flujo = 2; pintar('#panel-t');
  } else if (f.id === 'f-permisos') {
    const perm = $$('[name="perm"]:checked', f).map((x) => c.lee[Number(x.value)]);
    if (!perm.length) { $('#perm-err').textContent = 'Elige al menos un permiso, o cancela.'; $('[name="perm"]', f).focus(); return; }
    cuentas[c.id] = { ...cuentas[c.id], permisos: perm, desde: cuentas[c.id]?.desde || new Date().toISOString() };
    desvinculadas.delete(c.id); guardar();
    flujo = 3; pintar('#panel-t'); anunciar(`${c.nombre} vinculada`);
  } else if (f.id === 'f-consulta') {
    const k = leerConsulta();
    if (!validar(k)) return;
    consultas[c.id] = k; desvinculadas.delete(c.id); guardar();
    pintar('#panel-t'); anunciar('Configuración guardada');
  }
}
