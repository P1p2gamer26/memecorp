// Comprueba el mínimo privilegio: la app inserta en decision_log pero no puede editarlo ni borrarlo; el trigger frena incluso al dueño. Todo en transacciones que se revierten.
import pg from 'pg';
import { randomUUID } from 'node:crypto';

async function attempt(url, sql) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  const id = randomUUID();
  try {
    await c.query('BEGIN');
    await c.query("INSERT INTO decision_log (id, type, created_at, payload, prev_hash, hash) VALUES ($1, 'ENGINE_DECISION', now(), '{\"prueba\":true}', 'CHECK', $2)", [id, `check-${id}`]);
    if (sql) await c.query(sql.replace('$ID', `'${id}'`));
    return 'PERMITIDO';
  } catch (e) { return `rechazado (${e.code}: ${e.message.split('\n')[0]})`; } finally { await c.query('ROLLBACK').catch(() => {}); await c.end(); }
}

const app = process.env.DATABASE_URL, mig = process.env.DATABASE_URL_MIGRATOR;
const results = {
  'app INSERT decision_log': await attempt(app),
  'app UPDATE decision_log': await attempt(app, "UPDATE decision_log SET payload = '{}' WHERE id = $ID"),
  'app DELETE decision_log': await attempt(app, 'DELETE FROM decision_log WHERE id = $ID'),
  'app TRUNCATE decision_log': await attempt(app, 'TRUNCATE decision_log'),
  'migrator UPDATE decision_log (trigger)': await attempt(mig, "UPDATE decision_log SET payload = '{}' WHERE id = $ID"),
  'migrator DELETE decision_log (trigger)': await attempt(mig, 'DELETE FROM decision_log WHERE id = $ID'),
  'app DROP TABLE cases': await attempt(app, 'DROP TABLE cases'),
};
for (const [k, v] of Object.entries(results)) console.log(`${k.padEnd(42)} ${v}`);
const ok = results['app INSERT decision_log'] === 'PERMITIDO' && Object.entries(results).filter(([k]) => !k.includes('INSERT')).every(([, v]) => v.startsWith('rechazado'));
console.log(ok ? '✓ mínimo privilegio verificado' : '✗ revisar privilegios');
process.exit(ok ? 0 : 1);
