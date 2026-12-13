// Servidor de la V2: sirve v2/front y la API. Uso: npm start (lee .env.local). Escucha solo en 127.0.0.1 salvo que HOST diga otra cosa.
import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join, dirname, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuleset, changelog } from './rules/validate.mjs';
import { getSource, sourceIndex } from './rules/sources.mjs';
import { decideWith } from './engine/index.mjs';
import { extract } from './engine/extract.mjs';
import { cleanRelato, looksLikeInjection } from './engine/sanitize.mjs';
import { append, getEntry, verifyChain, recent } from './audit/log.mjs';
import { computeKpis } from './audit/kpis.mjs';
import { flowData, decisionPath } from './audit/arbol.mjs';
import { engineRecord } from './audit/record.mjs';
import { replay } from './audit/replay.mjs';
import * as review from './review/service.mjs';
import { HttpError } from './review/service.mjs';
import { estadisticas } from './stats/estadisticas.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const FRONT = join(ROOT, 'front');
const PORT = Number(process.env.PORT || 4174);
const HOST = process.env.HOST || '127.0.0.1';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const MAX_BODY = 8 * 1024;
const TURN_TTL_MS = 15 * 60 * 1000;

const L = loadRuleset();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const SECURITY = {
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY',
  'permissions-policy': 'microphone=(self), camera=(), geolocation=()', 'cross-origin-opener-policy': 'same-origin',
};

// Límite de peticiones en memoria, por IP y por grupo de rutas.
const LIMITS = { orientar: [20, 60_000], casos: [10, 60_000], revision: [60, 60_000], verificar: [30, 60_000], otros: [120, 60_000] };
const hits = new Map();
function limited(ip, group) {
  const [max, win] = LIMITS[group];
  const k = `${group}|${ip}`;
  const now = Date.now();
  const h = (hits.get(k) ?? []).filter((t) => now - t < win);
  h.push(now);
  hits.set(k, h);
  return h.length > max;
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (!h.some((t) => now - t < 60_000)) hits.delete(k); }, 60_000).unref();

// Turnos con pregunta pendiente: solo hechos tipados, nunca el relato. Caducan a los 15 minutos.
const turns = new Map();
setInterval(() => { const now = Date.now(); for (const [k, t] of turns) if (t.expires < now) turns.delete(k); }, 60_000).unref();
setInterval(() => review.purgeExpired().catch(() => {}), 10 * 60_000).unref();

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SECURITY, ...headers });
  res.end(JSON.stringify(body));
};

async function readJson(req) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'Se espera JSON.');
  let size = 0;
  const chunks = [];
  for await (const c of req) { size += c.length; if (size > MAX_BODY) throw new HttpError(413, 'La petición es demasiado grande.'); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw new HttpError(400, 'JSON inválido.'); }
}

const forPerson = (out) => { const { trace, ...rest } = out; return rest; };

async function finish(out, { extraction, facts, asked, questionsAsked, parentId, injection }) {
  const entry = await append('ENGINE_DECISION', { ...engineRecord({ extraction, facts, asked, questionsAsked, out, L }), injectionSuspected: Boolean(injection) }, parentId);
  const body = { decisionId: entry.id, decisionHash: entry.hash, ...forPerson(out), extractor: { model: extraction.model, promptVersion: extraction.promptVersion, fallback: Boolean(extraction.fallback) } };
  if (out.outcome === 'ASK') {
    const turnId = randomUUID();
    turns.set(turnId, { facts, extraction, asked, questionsAsked, fact: out.question.fact, options: out.question.options.map((o) => o.value), decisionId: entry.id, injection, expires: Date.now() + TURN_TTL_MS });
    body.turnId = turnId;
  }
  if (out.outcome === 'HUMAN_REVIEW' || out.urgent) body.canOpenCase = true;
  return body;
}

async function orientar(req) {
  const { relato } = await readJson(req);
  const clean = cleanRelato(relato);
  if (!clean.ok) throw new HttpError(400, clean.reason);
  const injection = looksLikeInjection(clean.text);
  const extraction = await extract(clean.text);
  const out = decideWith(L, extraction.facts, { asked: [], questionsAsked: 0 });
  return finish(out, { extraction, facts: extraction.facts, asked: [], questionsAsked: 0, parentId: null, injection });
}

async function responder(req) {
  const { turnId, value } = await readJson(req);
  const t = typeof turnId === 'string' ? turns.get(turnId) : null;
  if (!t) throw new HttpError(410, 'La pregunta caducó. Vuelve a contar tu caso.');
  if (value !== null && !t.options.some((o) => o === value)) throw new HttpError(400, 'Elige una de las opciones.');
  turns.delete(turnId);
  const facts = { ...t.facts };
  if (value === null) delete facts[t.fact]; else facts[t.fact] = { value, confidence: 1 };
  const questionsAsked = t.questionsAsked + 1;
  const asked = [...t.asked, t.fact];
  const out = decideWith(L, facts, { asked, questionsAsked });
  return finish(out, { extraction: t.extraction, facts, asked, questionsAsked, parentId: t.decisionId, injection: t.injection });
}

async function verificar(id) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(404, 'Decisión no encontrada.');
  const d = await getEntry(id);
  if (!d) throw new HttpError(404, 'Decisión no encontrada.');
  const chain = await verifyChain(id);
  const rep = d.type === 'ENGINE_DECISION' ? replay(d.payload) : null;
  return {
    decisionId: id, type: d.type, hash: d.hash, prevHash: d.prevHash, position: d.seq, createdAt: d.createdAt,
    chain, replay: rep, ok: chain.ok && (rep ? rep.ok : true),
    note: 'El replay reproduce la decisión del motor con los hechos registrados y la versión archivada del ruleset. No repite la extracción del modelo de lenguaje.',
  };
}

// Para que el panel deje verificar una decisión reciente: solo id, tipo y fecha (sin relato ni datos personales).
async function recentForPanel() {
  const rows = await recent(8).catch(() => []);
  return rows.filter((r) => r.type === 'ENGINE_DECISION').map((r) => ({ id: r.id, createdAt: r.createdAt, hash: `${r.hash.slice(0, 16)}…` }));
}

async function camino(id) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(404, 'Decisión no encontrada.');
  const d = await getEntry(id);
  if (!d || d.type !== 'ENGINE_DECISION') throw new HttpError(404, 'Decisión no encontrada.');
  return decisionPath(d.payload);
}

async function transparency() {
  const rs = L.ruleset;
  const resultsDir = join(ROOT, 'bench', 'results');
  const metrics = [];
  for (const f of (await readdir(resultsDir).catch(() => [])).filter((x) => x.endsWith('.json')).sort()) {
    try { metrics.push({ file: f, ...JSON.parse(await readFile(join(resultsDir, f), 'utf8')).metrics }); } catch { }
  }
  const brief = (b) => ({ sourceId: b.sourceId, norm: b.norm, article: b.articleLabel ?? null, quote: b.quote, url: getSource(b.sourceId)?.url });
  const chain = await verifyChain().catch(() => ({ ok: false, why: 'sin base de datos' }));
  const gaps = JSON.parse(readFileSync(join(ROOT, 'rules', 'source-gaps.json'), 'utf8')).gaps;
  return {
    principle: 'El modelo entiende, las reglas deciden, los humanos validan y las pruebas verifican. El modelo de lenguaje nunca elige la autoridad ni crea reglas activas.',
    ruleset: { version: rs.version, hash: L.hash, approvedBy: L.entry.approvedBy, released: L.entry.released, confidenceThreshold: rs.config.confidenceThreshold, violenceThreshold: rs.config.violenceThreshold, maxQuestions: rs.config.maxQuestions, reviewEtaHours: rs.config.reviewEtaHours },
    rules: rs.rules.filter((r) => r.status !== 'retired').sort((a, b) => b.priority - a.priority).map((r) => ({
      id: r.id, status: r.status, priority: r.priority, when: r.when,
      authority: r.authority?.type === 'fixed' ? r.authority.name : r.authority?.type === 'by_amount' ? (r.authority.area === 'sucesion' ? 'Juez según el valor de la herencia' : 'Juez civil según el monto') : r.authority?.type === 'human_review' ? 'Revisión humana' : null,
      explanation: r.explanation ?? null, gap: r.gap ?? null, legalBasis: (r.legalBasis ?? []).map(brief),
      steps: (r.steps ?? []).map((s) => ({ text: s.text, if: s.if ?? null, legalBasis: s.legalBasis.map(brief) })),
    })),
    conciliation: { id: rs.conciliation.id, requiredFor: rs.conciliation.requiredFor, exceptions: rs.conciliation.exceptions.map((e) => ({ id: e.id, text: e.text, legalBasis: e.legalBasis.map(brief) })) },
    changelog: changelog().entries,
    metrics,
    sourceGaps: [...rs.rules.filter((r) => r.status === 'source_gap').map((r) => ({ gap: r.gap, where: `Regla ${r.id}`, behavior: 'Revisión humana con motivo SOURCE_GAP' })), ...(rs.conciliation.sourceGaps ?? []).map((g) => ({ gap: g, where: 'CONCILIACION_PREVIA', behavior: 'No se menciona la excepción' })), ...gaps],
    sources: sourceIndex().map((s) => ({ sourceId: s.sourceId, title: s.title, type: s.type, url: s.url, consultedAt: s.consultedAt })),
    chain: { ok: chain.ok, length: chain.length ?? 0, head: chain.head ?? null },
    limitations: [
      'Orienta; no presta asesoría jurídica ni reemplaza a un abogado.',
      'El panel de revisión no tiene autenticación en este prototipo: usa perfiles sintéticos. En producción: Autenticación Digital y control de acceso por roles.',
      'El replay reproduce la decisión del motor, no la extracción del modelo de lenguaje (que no es determinista).',
      'Las métricas del conjunto «nuevos-v2» se obtuvieron mientras se ajustaba el extractor de respaldo: están sobreajustadas. El set de motor-reglas viene de la V1.',
      'Solo se citan fuentes de la lista verificada. Lo que la lista no cubre se marca SOURCE_GAP y va a revisión humana.',
      'La versión 1.0.0 del ruleset la aprobó el equipo; falta la revisión de un abogado.',
      'Las reglas propuestas desde la revisión quedan en borrador; entran en producción solo al congelar una versión nueva, que vuelve a validar citas y banco de pruebas.',
    ],
  };
}

// Puertas de la portada: por cada puerta, las normas (legalBasis) de las reglas que mandan a esa misma puerta
// según bench/mapa-puertas-v1.json. Solo se usa la lista «si»; lo discutible no se muestra. Se calcula una vez.
const PUERTA_A_MAPA = { comisaria: 'comisaria_familia', inspeccion: 'inspeccion_policia', conciliacion: 'centro_conciliacion', juez: 'juez' };
// Reglas que van primero porque son las del texto «qué atiende» de la puerta (el sello muestra la primera cita).
const PRIMERO = { comisaria: ['VIOLENCIA', 'ALIMENTOS_MENORES'], inspeccion: ['CONVIVENCIA'], juez: ['ARRIENDO_RESTITUCION', 'DEUDA_TITULO_VALOR'] };
let puertasCache = null;
function puertas() {
  if (puertasCache) return puertasCache;
  const mapa = JSON.parse(readFileSync(join(ROOT, 'bench', 'mapa-puertas-v1.json'), 'utf8'));
  const byId = new Map(L.ruleset.rules.filter((r) => r.status !== 'retired').map((r) => [r.id, r]));
  const out = {};
  for (const [puerta, clave] of Object.entries(PUERTA_A_MAPA)) {
    const vistas = new Set(), citas = [];
    const si = mapa.puertas[clave]?.si ?? [];
    const orden = [...(PRIMERO[puerta] ?? []).filter((id) => si.includes(id)), ...si.filter((id) => !(PRIMERO[puerta] ?? []).includes(id))];
    for (const id of orden) {
      for (const b of byId.get(id)?.legalBasis ?? []) {
        const k = `${b.sourceId}|${b.article ?? b.articleLabel ?? ''}`;
        if (vistas.has(k)) continue;
        vistas.add(k);
        const s = getSource(b.sourceId);
        citas.push({ sourceId: b.sourceId, norm: b.norm, article: b.article ?? null, articleLabel: b.articleLabel ?? null, quote: b.quote, sourceTitle: s?.title, url: s?.url, consultedAt: s?.consultedAt });
      }
    }
    out[puerta] = citas;
  }
  return (puertasCache = { rulesetVersion: L.ruleset.version, nota: 'Normas de las reglas del motor que mandan a esta puerta. Equivalencias pendientes de visto bueno jurídico.', puertas: out });
}

async function api(req, res, path, ip) {
  const m = req.method;
  const group = path.startsWith('/api/orientar') ? 'orientar' : path.startsWith('/api/casos') && m === 'POST' ? 'casos' : path.startsWith('/api/revision') ? 'revision' : path.includes('/verificar') || path.includes('/camino') ? 'verificar' : 'otros';
  if (limited(ip, group)) return send(res, 429, { error: 'Demasiadas solicitudes. Espera un minuto.' }, { 'retry-after': '60' });
  const rev = () => review.reviewer(req.headers['x-revisor']);
  let p;
  if (m === 'GET' && path === '/api/salud') return send(res, 200, { ok: true, ruleset: L.ruleset.version });
  if (m === 'POST' && path === '/api/orientar') return send(res, 200, await orientar(req));
  if (m === 'POST' && path === '/api/orientar/responder') return send(res, 200, await responder(req));
  if (m === 'GET' && (p = path.match(/^\/api\/decisiones\/([^/]+)\/verificar$/))) return send(res, 200, await verificar(p[1]));
  if (m === 'POST' && path === '/api/casos') return send(res, 201, await review.createCase(await readJson(req)));
  if (m === 'GET' && (p = path.match(/^\/api\/casos\/([^/]+)$/))) return send(res, 200, await review.publicCase(p[1]));
  if (m === 'GET' && path === '/api/puertas') return send(res, 200, puertas());
  if (m === 'GET' && path === '/api/estadisticas') { const d = await estadisticas(); return d ? send(res, 200, d) : send(res, 503, { error: 'Las estadísticas no están disponibles ahora.' }); }
  if (m === 'GET' && path === '/api/transparencia') return send(res, 200, await transparency());
  if (m === 'GET' && path === '/api/panel') return send(res, 200, await computeKpis(L));
  if (m === 'GET' && path === '/api/panel/flujo') return send(res, 200, flowData(L));
  if (m === 'GET' && (p = path.match(/^\/api\/decisiones\/([^/]+)\/camino$/))) return send(res, 200, await camino(p[1]));
  if (m === 'GET' && path === '/api/panel/recientes') return send(res, 200, await recentForPanel());
  if (m === 'GET' && path === '/api/revision/perfiles') return send(res, 200, await review.reviewers());
  if (m === 'GET' && path === '/api/revision/cola') return send(res, 200, await review.queue(await rev()));
  if (m === 'GET' && path === '/api/revision/fuentes') { await rev(); return send(res, 200, review.sourcesForPicker()); }
  if (m === 'GET' && path === '/api/revision/borradores') { await rev(); return send(res, 200, await review.drafts()); }
  if ((p = path.match(/^\/api\/revision\/casos\/(PTA-[A-Z0-9]{4}-[A-Z0-9]{2})(\/[a-z]+)?$/))) {
    const [, code, action = ''] = p;
    if (m === 'GET' && !action) return send(res, 200, await review.caseDetail(code, await rev()));
    if (m === 'POST' && action === '/tomar') return send(res, 200, await review.take(code, await rev()));
    if (m === 'POST' && action === '/resolver') return send(res, 200, await review.resolve(code, await rev(), await readJson(req)));
    if (m === 'POST' && action === '/proponer') return send(res, 201, await review.propose(code, await rev(), await readJson(req)));
  }
  if (m === 'POST' && (p = path.match(/^\/api\/revision\/borradores\/([0-9a-f-]{36})\/(aprobar|rechazar)$/))) return send(res, 200, await review.decideDraft(p[1], await rev(), p[2] === 'aprobar'));
  return send(res, 404, { error: 'Ruta no encontrada.' });
}

async function staticFile(res, path) {
  const rel = normalize(decodeURIComponent(path === '/' ? '/index.html' : path));
  const f = join(FRONT, rel);
  if (!f.startsWith(FRONT + sep)) throw new HttpError(404, 'No encontrado');
  const body = await readFile(f).catch(() => null);
  if (!body) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', ...SECURITY }); return res.end('No encontrado'); }
  res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store', ...SECURITY });
  res.end(body);
}

// En los registros: método, ruta (con códigos e ids ocultos), estado y tiempo. Nunca el cuerpo.
const maskPath = (p) => p.replace(/PTA-[A-Z0-9]{4}-[A-Z0-9]{2}/g, 'PTA-****').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id');

http.createServer(async (req, res) => {
  const t0 = performance.now();
  const ip = (TRUST_PROXY && String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim()) || req.socket.remoteAddress;
  let path = '/';
  try {
    path = new URL(req.url, 'http://x').pathname;
    if (path.startsWith('/api/')) await api(req, res, path, ip);
    else if (req.method === 'GET' || req.method === 'HEAD') await staticFile(res, path);
    else send(res, 405, { error: 'Método no permitido.' });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(`error ${req.method} ${maskPath(path)}: ${String(e.message).split('\n')[0].slice(0, 160)}`);
    if (!res.headersSent) send(res, status, { error: status === 500 ? 'Error interno. Intenta de nuevo.' : e.message });
  } finally {
    if (path.startsWith('/api/')) console.log(`${req.method} ${maskPath(path)} ${res.statusCode} ${Math.round(performance.now() - t0)}ms`);
  }
}).listen(PORT, HOST, () => console.log(`¿A qué puerta toco? V2 en http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT} · ruleset ${L.ruleset.version}`));
