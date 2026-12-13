import pg from 'pg';

let p;
// Conexión con el rol de la aplicación (sin UPDATE/DELETE en decision_log).
export function pool() {
  if (!p) {
    if (!process.env.DATABASE_URL) throw new Error('falta DATABASE_URL');
    p = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 8, ssl: process.env.PGSSL === 'require' ? { rejectUnauthorized: true } : undefined });
  }
  return p;
}
