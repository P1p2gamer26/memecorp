// Prueba una extracción real e imprime solo hechos y metadatos (nunca credenciales). Uso: node tools/try-extract.mjs "relato"
import { extract } from '../engine/extract.mjs';
import { cleanRelato } from '../engine/sanitize.mjs';
const c = cleanRelato(process.argv[2] ?? 'el inquilino no me paga hace 3 meses y tengo contrato firmado');
const t0 = performance.now();
const r = await extract(c.text);
console.log(JSON.stringify({ model: r.model, fallback: Boolean(r.fallback), error: r.error, ms: Math.round(performance.now() - t0), facts: r.facts }, null, 1));
