// Comprueba que el front tolera cualquier respuesta del back. Uso: node pruebas/integracion.mjs
import http from 'node:http';
import assert from 'node:assert/strict';

let modo, recibido, llamadas = 0;
const R = {
  bien: { tipo: 'respuesta', ruta: 'convivencia_ruido', certeza: 'alta', emergencia: false, senales: ['ruido'], lineas: ['123', '999'] },
  inventada: { tipo: 'respuesta', ruta: 'superintendencia_de_vecinos', certeza: 'alta' },
  duda: { tipo: 'respuesta', ruta: 'alimentos_ordinario', certeza: 'baja' },
  pregunta: { tipo: 'pregunta', id: 'x', texto: '¿Viven juntos?', opciones: [['si', 'Sí'], ['no', 'No']] },
};
const srv = http.createServer((q, r) => {
  let b = ''; q.on('data', (d) => { b += d; }).on('end', () => {
    llamadas += 1; recibido = b && JSON.parse(b);
    if (modo === 'error') return r.writeHead(500).end();
    if (modo === 'basura') return r.end('<html>');
    if (modo === 'lento') return setTimeout(() => r.end('{}'), 1500);
    return r.end(JSON.stringify(R[modo]));
  });
}).listen(0);
await new Promise((ok) => srv.once('listening', ok));
const nada = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { localStorage: nada, sessionStorage: nada, window: { CONFIG: { api: `http://127.0.0.1:${srv.address().port}`, tiempoMaximoMs: 500 } } });
console.warn = () => {};
const { orientar } = await import('../front/js/servicio.js');
const { RUTAS } = await import('../front/js/motor/rutas.js');
R.bien.ruta = Object.keys(RUTAS).find((k) => /convivencia/.test(k));

const ruido = 'el vecino pone música toda la noche';
const casos = {
  'usa la ruta del agente y descarta líneas que no existen': async () => { modo = 'bien'; const o = await orientar(ruido, {}); assert.equal(o.origen, 'agente'); assert.deepEqual(o.lineas, ['123']); },
  'descarta una ruta inventada': async () => { modo = 'inventada'; const o = await orientar(ruido, {}); assert.equal(o.origen, 'reglas'); assert.ok(RUTAS[o.ruta]); },
  'con certeza baja remite a una persona': async () => { modo = 'duda'; assert.equal((await orientar(ruido, {})).remite, true); },
  'acepta preguntas del agente': async () => { modo = 'pregunta'; assert.equal((await orientar(ruido, {})).tipo, 'pregunta'); },
  'back con error 500': async () => { modo = 'error'; assert.equal((await orientar(ruido, {})).origen, 'reglas'); },
  'back que no devuelve JSON': async () => { modo = 'basura'; assert.equal((await orientar(ruido, {})).origen, 'reglas'); },
  'back que no responde a tiempo': async () => { modo = 'lento'; assert.equal((await orientar(ruido, {})).origen, 'reglas'); },
  'un riesgo para la vida no sale a la red': async () => { modo = 'bien'; const n = llamadas; const o = await orientar('no quiero vivir más', {}); assert.equal(o.emergencia, true); assert.equal(llamadas, n); },
  'el relato sale sin teléfono, cédula ni correo': async () => { modo = 'bien'; await orientar(`${ruido}, mi cédula es 1020304050, cel 3101234567, ana@ejemplo.test`, {}); assert.doesNotMatch(recibido.relato, /1020304050|3101234567|ana@/); },
};
let mal = 0;
for (const [n, f] of Object.entries(casos)) { try { await f(); console.log(`ok  ${n}`); } catch (e) { mal += 1; console.log(`MAL ${n}: ${e.message}`); } }
srv.closeAllConnections(); srv.close();
process.exitCode = mal ? 1 : 0;
