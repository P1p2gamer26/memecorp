// Comprueba que los secretos están configurados y funcionan, sin imprimir sus valores.
// Uso: node scripts/verificar-entorno.mjs
// Carga %USERPROFILE%\.memecorp\.env (o MEMECORP_ENV_FILE) si existe; en Render y CI usa las variables del entorno.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const envFile = process.env.MEMECORP_ENV_FILE || join(homedir(), '.memecorp', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

let fallos = 0;
const ok = (m) => console.log(`  ok    ${m}`);
const mal = (m) => { fallos++; console.log(`  FALLA ${m}`); };

console.log(`Archivo de secretos: ${existsSync(envFile) ? envFile : '(no hay; se usan variables del entorno)'}`);

// Claude API: listar modelos no consume tokens.
const key = process.env.ANTHROPIC_API_KEY;
if (!key) mal('ANTHROPIC_API_KEY no está definida');
else {
  try {
    const r = await fetch('https://api.anthropic.com/v1/models?limit=1', {
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(10000),
    });
    r.ok ? ok('Claude API responde con la clave') : mal(`Claude API respondió ${r.status} (clave inválida o sin permisos)`);
  } catch (e) { mal(`Claude API no responde: ${e.message}`); }
}

// Neon: consulta por HTTP, sin instalar el driver de Postgres.
const db = process.env.DATABASE_URL;
if (!db) mal('DATABASE_URL no está definida');
else {
  try {
    const u = new URL(db);
    if (!/sslmode=require/.test(u.search)) mal('DATABASE_URL no lleva sslmode=require');
    const r = await fetch(`https://${u.hostname}/sql`, {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { 'content-type': 'application/json', 'Neon-Connection-String': db },
      body: JSON.stringify({ query: 'select current_database() as db, version() as v', params: [] }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) ok(`Neon responde (base ${j.rows?.[0]?.db}, host ${u.hostname.split('.')[0]})`);
    else mal(`Neon respondió ${r.status}: ${j.message || 'sin detalle'}`);
  } catch (e) { mal(`Neon no responde: ${e.message}`); }
}

console.log(fallos ? `\n${fallos} problema(s).` : '\nTodo listo.');
process.exit(fallos ? 1 : 0);
