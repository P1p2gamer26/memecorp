// Carga secretos locales sin sobrescribir lo que ya venga del entorno (en Render/Neon todo llega por variables). Primero v2/.env.local, luego ~/.memecorp/.env (donde el equipo guarda la key de Anthropic).
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

for (const f of [join(dirname(fileURLToPath(import.meta.url)), '..', '.env.local'), join(homedir(), '.memecorp', '.env')]) {
  if (existsSync(f)) process.loadEnvFile(f);
}
