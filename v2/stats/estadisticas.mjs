// Estadísticas públicas de la V2: traducción a Node de puerta/chat.py (V1), líneas 719-775.
// Lee la tabla `casos` de ClickHouse (solo lectura, credencial CLICKHOUSE_LEE): son los casos de la V1;
// la V2 no escribe en ClickHouse. Mismas consultas y mismas reglas de privacidad que la V1:
// todo grupo con menos de 5 casos sale como null («menos de 5») y todo se redondea a múltiplos de 5,
// para que restar el total menos los grupos visibles no revele el oculto.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const MINIMO = 5;
const CACHE_MS = 5 * 60 * 1000; // el tablero no necesita más frescura y ClickHouse duerme
const TIMEOUT_MS = 20_000;

const R = (x) => `toUInt64(round(${x} / 5) * 5)`;
const N = `if(count() < ${MINIMO}, NULL, ${R('count()')})`;
const VIOL = "riesgo != '' OR tramite IN ('violencia_intrafamiliar', 'derechos_menor_icbf')";
export const CONSULTAS = {
  resumen: `SELECT ${R('count()')} total, ${R('countIf(remitido = 1)')} remitidos, ${R("countIf(riesgo != '')")} con_riesgo, `
    + `${R("countIf(origen = 'prueba')")} prueba, uniqIf(municipio, municipio != 'sin dato') municipios, `
    + 'toString(min(hora)) desde, toString(max(hora)) hasta FROM casos',
  municipios: `SELECT municipio, ${N} n, if(count() < ${MINIMO}, '', topK(1)(tramite)[1]) tramite FROM casos `
    + "WHERE municipio != 'sin dato' GROUP BY municipio ORDER BY count() DESC",
  tramites: `SELECT tramite, ${N} n, if(count() < ${MINIMO}, NULL, round(avg(remitido) * 100)) pct_remitido `
    + 'FROM casos GROUP BY tramite ORDER BY count() DESC',
  horas: `SELECT toDayOfWeek(hora) dia, toHour(hora) h, ${N} n, `
    + `if(countIf(${VIOL}) < ${MINIMO}, NULL, ${R(`countIf(${VIOL})`)}) violencia `
    + 'FROM casos GROUP BY dia, h',
  riesgo: `SELECT riesgo, ${N} n FROM casos WHERE riesgo != '' GROUP BY riesgo ORDER BY count() DESC`,
  sedes_pedidas: `SELECT municipio, tipo_sede, ${N} n FROM casos WHERE municipio != 'sin dato' AND tipo_sede != '' `
    + `GROUP BY municipio, tipo_sede HAVING count() >= ${MINIMO} ORDER BY count() DESC`,
};

// Coordenadas, títulos y sedes existentes: generados por tools/build-estadisticas-base.py desde los datos de la V1.
let base;
const cargarBase = () => (base ??= JSON.parse(readFileSync(join(ROOT, 'stats', 'estadisticas-base.json'), 'utf8')));

async function consultar(sql) {
  const url = process.env.CLICKHOUSE_URL, cred = process.env.CLICKHOUSE_LEE;
  if (!url || !cred) throw new Error('sin CLICKHOUSE_URL o CLICKHOUSE_LEE');
  const r = await fetch(`${url.replace(/\/+$/, '')}/?output_format_json_quote_64bit_integers=0`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(cred).toString('base64')}` },
    body: `${sql} FORMAT JSON`,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`ClickHouse respondió ${r.status}`);
  return (await r.json()).data;
}

async function calcular() {
  const b = cargarBase();
  const entradas = await Promise.all(Object.entries(CONSULTAS).map(async ([k, q]) => [k, await consultar(q)]));
  const d = Object.fromEntries(entradas);
  const tiene = new Set(b.tiene);
  d.sin_sede = d.sedes_pedidas.filter((x) => !tiene.has(`${x.municipio}|${x.tipo_sede}`)).slice(0, 12);
  delete d.sedes_pedidas;
  d.coords = b.coords;
  d.titulos = b.titulos;
  d.minimo = MINIMO;
  d.fuente = 'Casos orientados por la V1 (tabla casos en ClickHouse). Los casos de la V2 todavía no se suman aquí.';
  return d;
}

// Caché de 5 minutos. Si ClickHouse falla y ya hay datos, se sirven los últimos; si no hay, null (el servidor responde 503).
let cache = { t: 0, datos: null };
export async function estadisticas() {
  if (Date.now() - cache.t > CACHE_MS) {
    try {
      cache = { t: Date.now(), datos: await calcular() };
    } catch (err) {
      console.error(`estadísticas no disponibles: ${err.name}: ${err.message}`);
      if (cache.datos) cache.t = Date.now() - CACHE_MS + 30_000; // reintenta en 30 s sin martillar ClickHouse
    }
  }
  return cache.datos;
}
