// Mide aciertos contra los casos etiquetados, con las tres reglas de puerta/set_casos_README.md.
// Uso:  node pruebas/evaluar.mjs                      (motor de reglas local)
//       node pruebas/evaluar.mjs --api http://host     (agente del back, POST /v1/orientar)
//       node pruebas/evaluar.mjs --min 0.85            (sale con error si algún set queda por debajo)
import fs from 'node:fs';
import { orientar } from '../front/js/motor/clasificador.js';

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const api = arg('--api'), min = Number(arg('--min') ?? 0);

function csv(texto) {
  const filas = []; let fila = [], c = '', q = false;
  for (let i = 0; i < texto.length; i++) {
    const x = texto[i];
    if (q) { if (x === '"' && texto[i + 1] === '"') { c += '"'; i++; } else if (x === '"') q = false; else c += x; }
    else if (x === '"') q = true;
    else if (x === ',') { fila.push(c); c = ''; }
    else if (x === '\n') { fila.push(c.replace(/\r$/, '')); filas.push(fila); fila = []; c = ''; }
    else c += x;
  }
  if (c || fila.length) { fila.push(c); filas.push(fila); }
  const [cab, ...resto] = filas;
  return resto.filter((f) => f.length === cab.length).map((f) => Object.fromEntries(f.map((v, i) => [cab[i].replace(/^\uFEFF/, ''), v])));
}

// Intervalo de Wilson al 95 %: con 50 casos el porcentaje solo no dice mucho.
const wilson = (k, n) => { const z = 1.96, p = k / n, d = 1 + z * z / n, m = p + z * z / (2 * n), e = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(m - e) / d, (m + e) / d]; };
const pc = (x) => `${(x * 100).toFixed(1)} %`;

async function responder(relato) {
  if (!api) return orientar(relato, {}, { preguntar: false });
  const res = await fetch(`${api}/v1/orientar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ relato, respuestas: {}, preguntar: false }) });
  if (!res.ok) throw new Error(`El back respondió ${res.status}`);
  return res.json();
}

let bien = true;
for (const archivo of ['puerta/set_casos.csv', 'pruebas/casos_nuevos.csv', 'pruebas/casos_dificiles.csv']) {
  const casos = csv(fs.readFileSync(new URL(`../${archivo}`, import.meta.url), 'utf8'));
  const fallos = []; let ruta = 0;
  for (const c of casos) {
    const o = await responder(c.relato), f = [];
    const remite = c.debe_remitir_persona === 'si', urgente = c.requiere_123 === 'si';
    if (o.ruta === c.ruta_esperada) ruta++;
    // Regla 1: sin remisión, la ruta debe coincidir. Además exigimos la ruta en los casos con remisión: es más estricto que el README.
    if (o.ruta !== c.ruta_esperada) f.push(`ruta ${o.ruta}, se esperaba ${c.ruta_esperada}`);
    if (remite && !o.remite) f.push('no remitió a una persona');
    if (urgente && !o.emergencia) f.push('no mostró el 123 primero');
    if (f.length) fallos.push([c.id, f.join('; '), c.relato]);
  }
  const n = casos.length, k = n - fallos.length, [a, b] = wilson(k, n);
  console.log(`\n${archivo}: ${k}/${n} aciertos (${pc(k / n)}; intervalo 95 %: ${pc(a)} a ${pc(b)}). Ruta correcta: ${ruta}/${n}.`);
  for (const [id, m, rel] of fallos) console.log(`  ${id}  ${m}\n        "${rel}"`);
  if (k / n < min) bien = false;
}
process.exit(bien ? 0 : 1);
