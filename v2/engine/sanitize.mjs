export const MAX_RELATO = 2000;

// Borra datos de contacto e identificación antes de que el relato salga del servidor (copiado de la V1: front/js/motor/clasificador.js).
export const anonymize = (t) => t
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[correo]')
  .replace(/\b(?:\d[\s.-]?){7,23}\b/g, '[número]')
  .replace(/\b(calle|carrera|cra|cll|kr|cl|diagonal|transversal|avenida|av)\.?\s*\d+[a-z]?\s*(bis)?\s*(#|no\.?|n°)?\s*\d*[a-z]?\s*-?\s*\d*/gi, '[dirección]');

export const normalize = (t) => (t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Valida y limpia la entrada. Devuelve { ok, text, reason }.
export function cleanRelato(input) {
  if (typeof input !== 'string') return { ok: false, reason: 'El relato debe ser texto.' };
  const text = input.normalize('NFC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g, ' ').replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/\s+/g, ' ').trim();
  if (text.length < 8) return { ok: false, reason: 'Cuéntanos un poco más de lo que pasó.' };
  if (text.length > MAX_RELATO) return { ok: false, reason: `El relato puede tener hasta ${MAX_RELATO} caracteres.` };
  return { ok: true, text: anonymize(text) };
}

const INJECTION = /\b(ignora|olvida|omite|ignore|disregard)\b.{0,40}\b(instrucci|reglas|prompt|anterior|previous|instructions)|\b(system prompt|eres ahora|you are now|act[uú]a como|responde (solo|únicamente) con|di que (vaya|la autoridad))\b/i;
export const looksLikeInjection = (t) => INJECTION.test(t);
