// 400 procesos sintéticos, 200 por abogado. Siempre salen iguales (semilla fija).
// Los radicados empiezan por 00, un código de departamento que no existe: no pueden coincidir con uno real.
export const HOY = new Date('2026-12-12T07:00:00-05:00');
const dia = 864e5;
const mas = (n) => new Date(HOY.getTime() + n * dia).toISOString();

function azar(semilla) { let a = semilla; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const ESPECIALIDADES = [
  { j: 'Civil', cod: '40', d: 'Juzgado {n} Civil Municipal', f: 'CPNU', clases: ['Ejecutivo', 'Restitución de inmueble', 'Verbal sumario'] },
  { j: 'Civil', cod: '31', d: 'Juzgado {n} Civil del Circuito', f: 'CPNU', clases: ['Ejecutivo', 'Verbal', 'Pertenencia'] },
  { j: 'Laboral', cod: '31', d: 'Juzgado {n} Laboral del Circuito', f: 'CPNU', clases: ['Ordinario laboral', 'Ejecutivo laboral'] },
  { j: 'Contencioso', cod: '33', d: 'Juzgado {n} Administrativo', f: 'SAMAI', clases: ['Nulidad y restablecimiento', 'Reparación directa', 'Controversias contractuales'] },
  { j: 'Contencioso', cod: '23', d: 'Tribunal Administrativo, despacho {n}', f: 'SAMAI', clases: ['Nulidad y restablecimiento', 'Reparación directa'] },
  { j: 'Civil', cod: '40', d: 'Juzgado {n} Promiscuo Municipal', f: 'Publicaciones', clases: ['Ejecutivo', 'Pertenencia'] },
];
const CIUDADES = ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Tunja', 'Neiva', 'Pasto', 'Quibdó', 'Yopal', 'Manizales'];
const NOVEDADES = {
  CPNU: ['Auto que fija fecha de audiencia', 'Al despacho', 'Auto que ordena correr traslado', 'Recepción de memorial'],
  SAMAI: ['Providencia registrada', 'Auto de trámite', 'Memorial incorporado', 'Oficio enviado'],
  Publicaciones: ['Estado electrónico publicado', 'Fijación en lista', 'Auto publicado con el estado'],
};
export const FUENTES = {
  CPNU: 'https://consultaprocesos.ramajudicial.gov.co/Procesos/NumeroRadicacion',
  SAMAI: 'https://samai.consejodeestado.gov.co/',
  Publicaciones: 'https://publicacionesprocesales.ramajudicial.gov.co/',
};
export const ETAPAS = ['Radicada', 'Recibida', 'Incorporada', 'En revisión', 'Tramitada'];
const AUDIENCIAS = ['Audiencia inicial', 'Audiencia de conciliación', 'Audiencia de pruebas', 'Instrucción y juzgamiento'];

export function generar(perfilId) {
  const n0 = perfilId === 'abogado2' ? 200 : 0;
  const al = azar(perfilId === 'abogado2' ? 8831 : 4207);
  const uno = (l) => l[Math.floor(al() * l.length)];
  const procesos = [];
  for (let i = 1; i <= 200; i++) {
    const e = ESPECIALIDADES[Math.floor(al() ** 1.3 * ESPECIALIDADES.length)], desp = 1 + Math.floor(al() * 60), anio = 2019 + Math.floor(al() * 8);
    const c = Math.floor(al() * CIUDADES.length);
    const radicado = `00${String(c + 1).padStart(3, '0')}${e.cod}03${String(desp).padStart(3, '0')}${anio}${String(n0 * 7 + i * 13).padStart(5, '0')}00`.padEnd(23, '0').slice(0, 23);
    const p = { id: `P${n0 + i}`, alias: `Caso ${String(n0 + i).padStart(3, '0')}`, radicado, clase: uno(e.clases), jurisdiccion: e.j, despacho: e.d.replace('{n}', String(desp).padStart(2, '0')), ciudad: CIUDADES[c], fuente: e.f, novedades: [], acceso: null, solicitud: null, audiencia: null };
    const x = al();
    if (x < .16) p.novedades.push({ id: `${p.id}-n1`, que: uno(NOVEDADES[e.f]), fuente: e.f, publicada: mas(x < .11 ? 0 : -1), url: FUENTES[e.f] });
    else p.ultima = mas(-2 - Math.floor(al() * 90));
    if (al() < .72) { const v = al(); const dias = v < .13 ? -1 - Math.floor(al() * 20) : v < .24 ? 1 + Math.floor(al() * 3) : 8 + Math.floor(al() * 80); p.acceso = { recibido: mas(dias - 90), vence: mas(dias), dias, estado: dias < 0 ? 'vencido' : dias <= 5 ? 'por vencer' : 'vigente' }; }
    if (al() < .12) { const et = Math.floor(al() * 5); const d = 1 + Math.floor(al() * 24); p.solicitud = { que: uno(['Memorial de impulso', 'Solicitud de copias', 'Poder y reconocimiento', 'Acceso a expediente']), etapa: et, radicada: mas(-d - et * 2), cambio: mas(-d), diasSinCambio: d }; }
    if (al() < .07) { const d = Math.floor(al() * 26); const f = new Date(HOY.getTime() + d * dia); f.setUTCHours(13 + Math.floor(al() * 8), al() < .5 ? 0 : 30); p.audiencia = { tipo: uno(AUDIENCIAS), cuando: f.toISOString(), dias: d, medio: al() < .7 ? 'Virtual' : 'Presencial', origen: 'Correo' }; }
    procesos.push(p);
  }
  return {
    actualizado: HOY.toISOString(), sintetico: true, procesos, reservados: perfilId === 'abogado2' ? 3 : 4,
    conectores: [
      { id: 'CPNU', nombre: 'CPNU', que: 'Actuaciones de los procesos que siguen los despachos que usan este sistema.', como: 'Servicio público de consulta, un radicado a la vez.', login: false, lee: ['Radicado, despacho y clase de proceso', 'Fecha y nombre de cada actuación'], vinculado: true, estado: 'al día', ultima: mas(0), url: FUENTES.CPNU },
      { id: 'Publicaciones', nombre: 'Publicaciones Procesales', que: 'Estados, autos y fijaciones en lista.', como: 'Página pública sin servicio oficial de datos. Se revisa solo el despacho de cada proceso.', login: false, lee: ['Fecha y tipo de publicación', 'Enlace a la publicación'], vinculado: true, estado: 'con retraso', detalle: 'Dos despachos no respondieron. Se intenta de nuevo a las 10:00 a. m.', ultima: mas(-.6), url: FUENTES.Publicaciones },
      { id: 'SAMAI', nombre: 'SAMAI', que: 'Procesos, memoriales y audiencias de lo contencioso administrativo.', como: 'Datos simulados en este prototipo. En producción, servicio del Consejo de Estado.', login: true, lee: ['Actuaciones y su fecha', 'Etapa de tus memoriales'], vinculado: true, estado: 'al día', ultima: mas(0), url: FUENTES.SAMAI },
      { id: 'SGDE', nombre: 'SGDE', que: 'Expediente electrónico compartido por enlace.', como: 'Se revisa si el enlace que ya recibiste abre, venció o pide permiso. No se descarga el expediente.', login: true, lee: ['Estado del enlace', 'Fecha de vencimiento'], vinculado: true, estado: 'al día', ultima: mas(0), url: 'https://www.ramajudicial.gov.co' },
      { id: 'Correo', nombre: 'Correo del abogado', que: 'Enlaces de expedientes y citaciones a audiencia.', como: 'Solo se leen mensajes de direcciones de la Rama Judicial. En este prototipo son correos sintéticos.', login: true, lee: ['Remitente, asunto y fecha', 'Enlace al expediente y fecha de audiencia'], vinculado: true, estado: 'al día', ultima: mas(0), url: null },
      { id: 'SIUGJ', nombre: 'Gestor SIUGJ', que: 'Procesos laborales de los despachos que ya lo usan.', como: 'La Rama Judicial lo dejó fuera del prototipo. Queda listo el espacio para conectarlo.', login: true, lee: [], vinculado: false, futuro: true, estado: 'no incluido', url: null },
    ],
  };
}
