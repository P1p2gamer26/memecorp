export const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, d = document) => d.querySelector(s);
export const $$ = (s, d = document) => [...d.querySelectorAll(s)];
export const anunciar = (t) => { const a = $('#anuncios'); a.textContent = ''; setTimeout(() => { a.textContent = t; }, 60); };
const TZ = 'America/Bogota';
export const fecha = (iso, o = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat('es-CO', { timeZone: TZ, ...o }).format(new Date(iso));
export const hora = (iso) => fecha(iso, { hour: 'numeric', minute: '2-digit', hour12: true });
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const T = {
  enviar: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  sonido: '<path d="M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  imprimir: '<path d="M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',
  tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  externo: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  contraste: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  familia: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="10" r="2.2"/><path d="M2.5 20c0-4 2.500-6 5.500-6s5.500 2 5.500 6M14.500 20c0-3 1-5 3-5s4 2 4 5"/>',
  vecinos: '<path d="M3 20V10l5-4 5 4v10M13 20v-8l4-3 4 3v8M2 20h20M7 20v-5h2v5"/>',
  acuerdo: '<path d="M3 7l5-1 4 3 4-3 5 1v8l-3 1-5 4-6-5-4-1zM12 9l-3 4 2 1 3-2 4 4"/>',
  barrio: '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="11" r="2"/><circle cx="19" cy="11" r="2"/><path d="M6 21c0-5 2.500-8 6-8s6 3 6 8"/>',
  balanza: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>',
  escudo: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/>',
  banco: '<path d="M3 9l9-5 9 5zM5 9v8M10 9v8M14 9v8M19 9v8M3 20h18"/>',
  sello: '<circle cx="12" cy="10" r="6.5"/><path d="M9.2 10.1l1.9 1.9 3.700-3.800M8.500 15.500 7 21l5-2.200L17 21l-1.500-5.500"/>',
  persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.500-8 8-8s8 3 8 8"/>',
};
export const icono = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${T[n]}</svg>`;
export const ICONO_PUERTA = { comisaria: 'familia', inspeccion: 'vecinos', conciliacion: 'acuerdo', equidad: 'barrio', juez: 'balanza', policia: 'escudo', superfinanciera: 'banco', persona: 'persona' };
export async function copiar(texto, aviso = 'Copiado') {
  try { await navigator.clipboard.writeText(texto); anunciar(aviso); return true; } catch { anunciar('No se pudo copiar. Selecciona el texto y cópialo.'); return false; }
}
