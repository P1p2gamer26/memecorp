import { randomUUID } from 'node:crypto';
import { canonical, sha256 } from '../engine/canonical.mjs';
import { pool } from '../db/pool.mjs';

export const GENESIS = 'GENESIS';
const CHAIN_LOCK = 7311;

export const entryHash = (prevHash, entry) => sha256(prevHash + canonical(entry));

const rowToEntry = (r) => ({ id: r.id, type: r.type, createdAt: new Date(r.created_at).toISOString(), parentId: r.parent_id ?? null, payload: r.payload });

// Agrega una entrada al final de la cadena. El candado serializa las escrituras para que dos decisiones no tomen el mismo prevHash.
export async function append(type, payload, parentId = null) {
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock($1)', [CHAIN_LOCK]);
    const last = await c.query('SELECT hash FROM decision_log ORDER BY seq DESC LIMIT 1');
    const prevHash = last.rows[0]?.hash ?? GENESIS;
    const entry = { id: randomUUID(), type, createdAt: new Date().toISOString(), parentId, payload };
    const hash = entryHash(prevHash, entry);
    await c.query('INSERT INTO decision_log (id, type, created_at, parent_id, payload, prev_hash, hash) VALUES ($1, $2, $3, $4, $5, $6, $7)', [entry.id, type, entry.createdAt, parentId, payload, prevHash, hash]);
    await c.query('COMMIT');
    return { ...entry, prevHash, hash };
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { c.release(); }
}

export async function getEntry(id) {
  const r = await pool().query('SELECT * FROM decision_log WHERE id = $1', [id]);
  return r.rows[0] ? { ...rowToEntry(r.rows[0]), prevHash: r.rows[0].prev_hash, hash: r.rows[0].hash, seq: Number(r.rows[0].seq) } : null;
}

// Recorre la cadena desde el inicio hasta `uptoId` (o hasta el final) y recalcula cada hash.
export async function verifyChain(uptoId = null) {
  const r = await pool().query('SELECT * FROM decision_log ORDER BY seq');
  let prev = GENESIS;
  let n = 0;
  for (const row of r.rows) {
    n++;
    if (row.prev_hash !== prev) return { ok: false, length: n, brokenAt: row.id, why: 'el enlace con la entrada anterior no coincide' };
    if (entryHash(prev, rowToEntry(row)) !== row.hash) return { ok: false, length: n, brokenAt: row.id, why: 'el contenido de la entrada fue alterado' };
    prev = row.hash;
    if (uptoId && row.id === uptoId) return { ok: true, length: n, head: prev };
  }
  if (uptoId) return { ok: false, length: n, why: 'la entrada no está en la cadena' };
  return { ok: true, length: n, head: prev };
}

export async function recent(limit = 20) {
  const r = await pool().query('SELECT id, type, created_at, hash, prev_hash FROM decision_log ORDER BY seq DESC LIMIT $1', [limit]);
  return r.rows.map((x) => ({ id: x.id, type: x.type, createdAt: x.created_at, hash: x.hash, prevHash: x.prev_hash }));
}
