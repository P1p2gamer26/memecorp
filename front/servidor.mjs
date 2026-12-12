// Servidor local sin dependencias. Uso: node front/servidor.mjs [puerto]
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.dirname(fileURLToPath(import.meta.url));
const puerto = Number(process.argv[2] || process.env.PORT || 4173);
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

http.createServer(async (q, r) => {
  try {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const f = path.join(raiz, u.endsWith('/') ? `${u}index.html` : u);
    if (!f.startsWith(raiz + path.sep)) throw new Error('fuera de la carpeta');
    const c = await fs.readFile(f);
    r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(c);
  } catch {
    r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No encontrado');
  }
}).listen(puerto, '127.0.0.1', () => console.log(`Hub Justicia en http://localhost:${puerto}`));
