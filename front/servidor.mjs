// Servidor local sin dependencias. Uso: node front/servidor.mjs [puerto]
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = process.env.SITIO || path.dirname(fileURLToPath(import.meta.url)); // SITIO: carpeta publicada (deploy)
const puerto = Number(process.argv[2] || process.env.PORT || 4173);
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf',
};

// /v1/* va al chat (puerta/chat.py): una sola dirección para el front y el chat, también detrás de un túnel.
const CHAT = process.env.CHAT_URL || 'http://127.0.0.1:8092';
function alChat(q, r) {
  const destino = new URL(q.url, CHAT);
  const p = http.request(destino, { method: q.method, headers: { 'content-type': q.headers['content-type'] || 'application/json', 'content-length': q.headers['content-length'] || 0 } }, (res) => {
    r.writeHead(res.statusCode, { 'content-type': res.headers['content-type'] || 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.pipe(r);
  });
  p.on('error', () => { if (!r.headersSent) r.writeHead(502, { 'content-type': 'application/json' }); r.end('{"error":"el chat no responde"}'); });
  p.setTimeout(120000, () => p.destroy());
  q.pipe(p);
}

http.createServer(async (q, r) => {
  if (q.url.startsWith('/v1/')) return alChat(q, r);
  try {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const f = path.join(raiz, u.endsWith('/') ? `${u}index.html` : u);
    if (!f.startsWith(raiz + path.sep)) throw new Error('fuera de la carpeta');
    const c = await fs.readFile(f);
    r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(c);
  } catch {
    r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No encontrado');
  }
}).listen(puerto, '127.0.0.1', () => console.log(`Mi Justicia en http://localhost:${puerto}`));
