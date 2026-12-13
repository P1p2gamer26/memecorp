# Secretos: Claude API, Neon y Render

Ninguna clave va en el repo, en el chat ni en OneDrive. Cada entorno guarda las suyas:

| Entorno | Dónde viven | `DATABASE_URL` apunta a |
|---|---|---|
| Local (este PC) | `%USERPROFILE%\.memecorp\.env` (fuera de OneDrive, solo lo lee tu usuario) | Neon rama `pruebas` |
| GitHub Actions | Settings > Secrets and variables > Actions | Neon rama `pruebas` |
| Render (demo para el jurado) | Panel del servicio > Environment | Neon rama `pruebas`, base `puerta`, rol `puerta_app` |

Neon: proyecto `puertas-dev`, una sola rama para todo: `pruebas` (local, CI y Render). La V2 usa la base `puerta` con los roles `puerta_migrator` (dueño del esquema) y `puerta_app` (la app, sin UPDATE/DELETE en el registro); los crea `v2/db/setup.mjs`. La rama `production` no se usa.

## 1. Claude API

Modelo: `claude-haiku-5-5` en todos los entornos (variable `EXTRACT_MODEL`; también es el valor por defecto del código). Ver [MODELOS.md](MODELOS.md).

1. En https://console.anthropic.com > **API Keys**, crea una clave llamada `memecorp-hackathon`.
2. En **Limits**, pon un tope de gasto mensual bajo, por ejemplo USD 20.
3. Si se filtra, revócala ahí mismo y crea otra.

Usa una clave para local y CI, y otra para Render. Así puedes revocar una sin tumbar la otra.

## 2. Neon

En https://console.neon.tech > `puertas-dev` > **Connect**, elige la rama y la opción **Pooled connection**, y copia la cadena. Debe llevar `sslmode=require`.

- Local, CI y Render usan la rama `pruebas`.

Si una cadena se filtra: ve a **Roles**, entra a `neondb_owner` y usa **Reset password**. Luego actualiza los tres lugares.

## 3. Local

```powershell
powershell -ExecutionPolicy Bypass -File scripts/configurar-secretos.ps1
node scripts/verificar-entorno.mjs
```

El primer script pide las claves sin mostrarlas en pantalla. El segundo prueba la clave de Claude (listar modelos, sin gastar tokens) y la base de Neon, y no imprime ningún valor.

Para correr cualquier script con los secretos cargados:

```powershell
node --env-file="$env:USERPROFILE\.memecorp\.env" v2/bench/run.mjs
```

## 4. GitHub Actions

En el repo, ve a **Settings > Secrets and variables > Actions > New repository secret** y crea:

- `ANTHROPIC_API_KEY`
- `DATABASE_URL_PRUEBAS` (rama `pruebas`)

En el workflow se usan así:

```yaml
env:
  ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
  DATABASE_URL: ${{ secrets.DATABASE_URL_PRUEBAS }}
```

Los PR de forks no reciben secretos. Un job que los necesite debe ir con `if: github.event_name == 'push'`.

## 5. Render

1. En https://dashboard.render.com > **New > Blueprint**, conecta `P1p2gamer26/memecorp`, rama `v2`. Render lee [render.yaml](render.yaml).
2. Render pide los valores marcados `sync: false`:
   - `ANTHROPIC_API_KEY`: la clave de Render.
   - `DATABASE_URL`: la cadena pooled de `pruebas` con el rol `puerta_app` y la base `puerta`.
   - `RELATO_KEY`: 32 bytes en base64.
   - `CLICKHOUSE_URL` y `CLICKHOUSE_LEE`: la URL HTTPS de ClickHouse Cloud y un `usuario:clave` **de solo lectura** sobre `casos`, para la pestaña Estadísticas. No uses `CLICKHOUSE_ESCRIBE` en la V2. En un servicio que ya existe, agrégalas a mano en *Environment*, porque el blueprint no las crea solo. Sin ellas, `/api/estadisticas` responde 503 y el resto de la app sigue igual.
3. Despliega en cada push a la rama `v2` (servicio en `v2/`, arranca con `node server.mjs`, escucha en `0.0.0.0` y `PORT`; salud en `/api/salud`).


## Reglas

- `.env` y `.env.*` están en `.gitignore`. Solo se sube `.env.example`, sin valores.
- Nunca imprimas una clave en logs, en respuestas de la API ni en el front. El navegador nunca recibe `ANTHROPIC_API_KEY`: solo el servidor llama a Claude.
- Antes de cada commit, revisa con `git diff --cached | Select-String "sk-ant-|postgresql://"`.
