// Crea la base, los roles (dueño de tablas y aplicación) y aplica schema.sql. Idempotente. Uso: npm run db:setup
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const need = (k) => { if (!process.env[k]) throw new Error(`falta la variable ${k}`); return process.env[k]; };
const ident = (s) => { if (!/^[a-z_]+$/.test(s)) throw new Error('identificador inválido'); return s; };
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

const su = new pg.Client({ connectionString: need('PGSUPER_URL') });
await su.connect();
for (const [role, pass] of [['puerta_migrator', need('PUERTA_MIGRATOR_PASSWORD')], ['puerta_app', need('PUERTA_APP_PASSWORD')]]) {
  const exists = (await su.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [role])).rowCount;
  // Solo un superusuario puede escribir NOSUPERUSER en un ALTER (Neon no da superusuario); al crear sí se acepta.
  await su.query(`${exists ? 'ALTER' : 'CREATE'} ROLE ${ident(role)} WITH LOGIN PASSWORD ${lit(pass)} ${exists ? '' : 'NOSUPERUSER '}NOCREATEDB NOCREATEROLE`);
}
if (!(await su.query("SELECT 1 FROM pg_database WHERE datname = 'puerta'")).rowCount) {
  // PG16+ (Neon): para crear una base con otro dueño hay que poder hacer SET ROLE a ese dueño.
  if (!(await su.query('SELECT rolsuper FROM pg_roles WHERE rolname = current_user')).rows[0].rolsuper) await su.query('GRANT puerta_migrator TO CURRENT_USER WITH SET TRUE');
  await su.query('CREATE DATABASE puerta OWNER puerta_migrator');
}
await su.end();

const puertaUrl = new URL(need('PGSUPER_URL'));
puertaUrl.pathname = '/puerta'; // conserva ?sslmode=require (Neon lo exige)
const db = new pg.Client({ connectionString: puertaUrl.toString() });
await db.connect();
await db.query('REVOKE ALL ON SCHEMA public FROM PUBLIC');
await db.query('GRANT USAGE, CREATE ON SCHEMA public TO puerta_migrator');
await db.query('GRANT USAGE ON SCHEMA public TO puerta_app');
await db.end();

const mig = new pg.Client({ connectionString: need('DATABASE_URL_MIGRATOR') });
await mig.connect();
await mig.query(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'schema.sql'), 'utf8'));
await mig.end();
console.log('Base puerta lista: roles puerta_migrator y puerta_app, esquema aplicado.');
