import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'sources');
const norm = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();

let INDEX;
const cache = {};
export function sourceIndex() {
  INDEX ??= JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf8')).sources;
  return INDEX;
}
export const getSource = (sourceId) => sourceIndex().find((s) => s.sourceId === sourceId) ?? null;

export function sourceText(sourceId) {
  if (!(sourceId in cache)) {
    const s = getSource(sourceId);
    const f = s && join(DIR, s.file);
    cache[sourceId] = f && existsSync(f) ? readFileSync(f, 'utf8').replace(/^---[\s\S]*?\n---\n/, '') : null;
  }
  return cache[sourceId];
}

// Texto de un artículo: de su encabezado al del siguiente. crossNext: el artículo transcribe otro, se corta en el num+1.
export function articleText(text, num, crossNext = false) {
  const m = text.match(new RegExp(`(^|\\n)\\s*ART[IÍ]CULO\\s+${num}\\s*[oº°]?\\s*[.-]`, 'i'));
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length);
  const next = crossNext ? new RegExp(`\\n\\s*ART[IÍ]CULO\\s+${Number.parseInt(num, 10) + 1}\\s*[oº°]?\\s*[.-]`, 'i') : /\n\s*ART[IÍ]CULO\s+\d+\s*[oº°]?\s*[.-]/i;
  const end = rest.search(next);
  return rest.slice(0, end === -1 ? 30000 : end).replace(/\s+/g, ' ').trim();
}

// { ok, reason } — la cita debe aparecer literal (salvo espacios y mayúsculas) dentro del artículo citado o, en páginas, en la página.
export function verifyQuote({ sourceId, article, quote, crossNext }) {
  const s = getSource(sourceId);
  if (!s) return { ok: false, reason: `sourceId desconocido: ${sourceId}` };
  const t = sourceText(sourceId);
  if (!t) return { ok: false, reason: `${sourceId}: no hay texto guardado` };
  if (!quote || quote.trim().length < 12) return { ok: false, reason: `${sourceId}: cita vacía o demasiado corta` };
  let scope = t;
  if (s.type === 'norma') {
    if (article === null || article === undefined) return { ok: false, reason: `${sourceId}: una norma se cita con artículo` };
    scope = articleText(t, article, crossNext);
    if (!scope) return { ok: false, reason: `${sourceId}: el artículo ${article} no está en el texto guardado` };
  }
  return norm(scope).includes(norm(quote)) ? { ok: true } : { ok: false, reason: `${sourceId} art. ${article ?? '-'}: no dice «${quote.slice(0, 80)}»` };
}
