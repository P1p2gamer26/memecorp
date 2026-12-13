// Set ciego: relatos reales anonimizados (puerta/casos_reales/reales.csv, conjunto=ciego), etiquetados con la puerta de la V1
// antes de que existieran las reglas de la V2. Nadie que ajuste reglas o prompt debe leerlos (PLAN_MODELO.md): este script
// solo imprime y guarda agregados, nunca relatos ni ids.
// Uso: node bench/ciego.mjs [--fallback] [--conjunto desarrollo [--detalle]]
// --conjunto desarrollo: la otra mitad de los relatos reales, la única que se puede leer y usar para corregir. --detalle solo funciona con ella.   (sin --fallback usa Claude; requiere ANTHROPIC_API_KEY, p. ej. con --import ./tools/load-env.mjs)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuleset } from '../rules/validate.mjs';
import { verifyQuote, getSource } from '../rules/sources.mjs';
import { simulate } from './core.mjs';
import { cleanRelato } from '../engine/sanitize.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const CSV = join(DIR, '..', '..', 'puerta', 'casos_reales', 'reales.csv');
if (process.argv.includes('--fallback')) process.env.EXTRACTOR = 'fallback';
const { extract } = await import('../engine/extract.mjs');

// CSV con comillas dobles (RFC 4180).
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (ch === '"') q = false; else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(field); field = ''; if (row.some((f) => f !== '')) rows.push(row); row = []; }
    else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const L = loadRuleset();
const rs = L.ruleset;
const mapa = JSON.parse(readFileSync(join(DIR, 'mapa-puertas-v1.json'), 'utf8'));
if (mapa.rulesetVersion !== rs.version) console.warn(`Aviso: el mapa es de ${mapa.rulesetVersion} y las reglas son ${rs.version}; revisa el mapa.`);
const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
const CONJUNTO = arg('--conjunto') ?? 'ciego';
if (!['ciego', 'desarrollo'].includes(CONJUNTO)) throw new Error('--conjunto debe ser ciego o desarrollo');
const DETALLE = process.argv.includes('--detalle');
if (DETALLE && CONJUNTO === 'ciego') throw new Error('El set ciego no se lee: --detalle solo con --conjunto desarrollo.');
const cases = parseCsv(readFileSync(CSV, 'utf8')).filter((c) => c.conjunto === CONJUNTO);

function invented(out) {
  const bad = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    if ('sourceId' in n && 'quote' in n) { if (!getSource(n.sourceId) || !verifyQuote(n).ok) bad.push(n.sourceId); return; }
    Object.values(n).forEach(walk);
  };
  walk(out);
  return bad.length;
}

function categoria(puertaV1, out) {
  if (out.outcome === 'HUMAN_REVIEW') return 'remitida';
  if (out.outcome !== 'ANSWER') return 'sin_respuesta';
  const m = mapa.puertas[puertaV1];
  if (!m) return 'sin_mapa';
  if (m.si.includes(out.ruleId)) return 'correcta';
  if (m.pendiente_juridico.includes(out.ruleId)) return 'discutible';
  return 'equivocada';
}

const rows = [];
let extractor = null, fallbackUsed = 0, errors = 0;
for (const c of cases) {
  const t0 = performance.now();
  const clean = cleanRelato(c.relato);
  if (!clean.ok) { rows.push({ puerta: c.puerta, certeza: c.certeza, cat: 'relato_invalido', ruleId: null, preguntas: 0, inventadas: 0, ms: 0 }); continue; }
  const ex = await extract(clean.text);
  extractor ??= ex.fallback && process.env.EXTRACTOR === 'fallback' ? 'palabras clave' : ex.model;
  if (ex.fallback) fallbackUsed++;
  if (ex.error) errors++;
  // Sin respuestas guardadas: cada pregunta del motor se contesta «no sé».
  const { out, asked } = simulate({}, ex.facts, L, {});
  if (DETALLE) console.log(`${c.id} [${c.puerta} · ${c.tramite}] → ${out.outcome} ${out.ruleId ?? ''} ${out.reviewReason ?? ''} ${asked.length ? '(preguntó ' + asked.join('→') + ')' : ''}\n   hechos ${JSON.stringify(Object.fromEntries(Object.entries(ex.facts ?? {}).map(([k, v]) => [k, v && typeof v === 'object' && 'value' in v ? `${v.value}@${v.confidence}` : v])))}\n   ${c.relato.slice(0, 220)}`);
  rows.push({ puerta: c.puerta, certeza: c.certeza, cat: categoria(c.puerta, out), ruleId: out.ruleId ?? null, reviewReason: out.reviewReason ?? null, soloMonto: out.outcome === 'HUMAN_REVIEW' && (out.missing ?? []).length > 0 && out.missing.every((f) => ['amountCop', 'monthlyRentCop', 'agreedTermMonths'].includes(f)), preguntas: asked.length, inventadas: invented(out), ms: Math.round(performance.now() - t0) });
}

const n = rows.length;
const count = (f) => rows.filter(f).length;
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const cats = ['correcta', 'discutible', 'equivocada', 'remitida', 'sin_respuesta', 'sin_mapa', 'relato_invalido'];
const tally = (g) => Object.fromEntries(cats.map((k) => [k, g.filter((r) => r.cat === k).length]).filter(([, v]) => v));
const group = (key) => Object.fromEntries([...new Set(rows.map((r) => r[key]))].sort().map((k) => [k, { n: count((r) => r[key] === k), ...tally(rows.filter((r) => r[key] === k)) }]));
const correcta = count((r) => r.cat === 'correcta');
const remitida = count((r) => r.cat === 'remitida');
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);

// Matriz puerta V1 × regla V2 (agregada; sin ids ni relatos).
const matriz = {};
for (const r of rows) { const k = r.ruleId ?? r.cat; (matriz[r.puerta] ??= {})[k] = (matriz[r.puerta][k] ?? 0) + 1; }

const metrics = {
  rulesetVersion: rs.version, rulesetHash: L.hash, mapa: 'bench/mapa-puertas-v1.json', fecha: new Date().toISOString().slice(0, 10),
  conjunto: CONJUNTO, extractor, casos: n, fallbackUsed, erroresExtractor: errors,
  categorias: tally(rows),
  aciertoSobreTotal: pct(correcta, n),
  aciertoSobreRespondidas: pct(correcta, n - remitida),
  aciertoConDiscutibles: pct(correcta + count((r) => r.cat === 'discutible'), n),
  puertaEquivocada: pct(count((r) => r.cat === 'equivocada'), n),
  remitidas: pct(remitida, n),
  motivosRemision: Object.fromEntries([...new Set(rows.filter((r) => r.cat === 'remitida').map((r) => r.reviewReason))].map((k) => [k, count((r) => r.cat === 'remitida' && r.reviewReason === k)])),
  // Remitidas solo porque falta el monto: en la simulación la persona contesta «no sé»; una persona real casi siempre lo sabe.
  remitidasSoloPorMonto: count((r) => r.soloMonto),
  conPreguntas: pct(count((r) => r.preguntas > 0), n),
  normasInventadas: rows.reduce((s, r) => s + r.inventadas, 0),
  avgMs: Math.round(ms.reduce((a, b) => a + b, 0) / (n || 1)), p95Ms: ms[Math.floor(n * 0.95)] ?? 0,
  porPuertaV1: group('puerta'), porCerteza: group('certeza'),
  limitaciones: 'Las preguntas del motor se contestan «no sé» (los casos no traen respuestas). Etiquetas de la V1 (taxonomía más gruesa) y mapa pendientes de visto bueno jurídico.',
};

console.log(`Conjunto ${CONJUNTO} (${n} casos, extractor ${extractor}, reglas ${rs.version})`);
console.log(`  correcta ${metrics.aciertoSobreTotal} % del total · ${metrics.aciertoSobreRespondidas} % de las respondidas · ${metrics.aciertoConDiscutibles} % contando discutibles`);
console.log(`  puerta equivocada entregada ${metrics.puertaEquivocada} % · remitidas a persona ${metrics.remitidas} % · normas inventadas ${metrics.normasInventadas}`);
console.log(`  remitidas solo por falta del monto (artefacto de contestar «no sé»): ${metrics.remitidasSoloPorMonto}`);
console.log('  categorías', metrics.categorias, '\n  motivos de remisión', metrics.motivosRemision);
console.log('  por puerta V1', Object.fromEntries(Object.entries(metrics.porPuertaV1).map(([k, v]) => [k, `${v.correcta ?? 0}/${v.n} (equivocada ${v.equivocada ?? 0}, remitida ${v.remitida ?? 0}, discutible ${v.discutible ?? 0})`])));
if (fallbackUsed && process.env.EXTRACTOR !== 'fallback') console.log(`  Ojo: ${fallbackUsed} casos usaron el respaldo por palabras clave (errores del modelo: ${errors}).`);

mkdirSync(join(DIR, 'results-ciego'), { recursive: true });
const tag = process.env.EXTRACTOR === 'fallback' ? 'fallback' : (process.env.EXTRACT_MODEL || 'claude-haiku-5-5');
writeFileSync(join(DIR, 'results-ciego', `${rs.version}-${tag}${CONJUNTO === 'ciego' ? '' : '-' + CONJUNTO}.json`), JSON.stringify({ metrics, matriz }, null, 2) + '\n');
