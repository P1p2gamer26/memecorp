# ¿A qué puerta toco? · V2

**El modelo entiende, las reglas deciden, los humanos validan y las pruebas verifican.** El modelo de lenguaje nunca elige la autoridad ni crea reglas activas.

La V1 (`front/`, `puerta/`, `pruebas/`) no se modificó y sigue funcionando. La V2 vive solo en esta carpeta.

## Cómo correrla (local)

Requisitos: Node 20+, PostgreSQL 17 local. Los secretos van en `v2/.env.local` (no se sube; ver `.env.example`).

```powershell
cd v2
npm install
npm run db:setup              # base puerta, roles puerta_migrator / puerta_app, esquema
node --env-file=.env.local tools/db-check.mjs   # prueba que la app no puede editar ni borrar el registro
npm start                     # http://127.0.0.1:4174
```

`tools/load-env.mjs` carga `v2/.env.local` y después `%USERPROFILE%\.memecorp\.env` (donde `scripts/configurar-secretos.ps1` guarda la key de Anthropic), sin sobrescribir lo que ya esté en el entorno; por eso la base de la V2 sale siempre de `.env.local`. Sin `ANTHROPIC_API_KEY` el extractor usa el respaldo por palabras clave (lo dice en cada respuesta). Para forzarlo: `$env:EXTRACTOR='fallback'`.

## Flujo

1. **Extracción** (`engine/extract.mjs`): Claude devuelve hechos tipados con confianza, solo por JSON Schema con enums. El relato se limpia, se le borran contactos y va entre etiquetas como dato (defensa contra prompt injection). Respaldo: `engine/extract-fallback.mjs`.
2. **Compuerta** (`engine/decide.mjs`): un hecho bajo el umbral cuenta como desconocido (la violencia usa un umbral menor). Máximo 1 pregunta; si sigue la duda, revisión humana.
3. **Reglas** (`rules/rulesets/1.0.0.json`): datos, en orden total de prioridad, violencia primero. Regla explícita de conciliación previa con excepciones citadas. Solo corren las `approved`.
4. **Fuentes** (`sources/SRC-xxx.md`, `sources/index.json`): 23 fuentes oficiales con URL y fecha. `node rules/validate.mjs` rechaza el ruleset si una cita no aparece literal en el artículo citado, o si su hash no coincide con `rules/changelog.json`.
5. **Registro** (`audit/`): cada decisión va a `decision_log` con prevHash/hash. La app no tiene UPDATE/DELETE y un trigger frena incluso al dueño. `GET /api/decisiones/:id/verificar` recorre la cadena y hace replay (reproduce el motor, no la extracción).
6. **Revisión humana** (`review/`): código PTA-XXXX-XX, ETA, canal y alternativa presencial. El relato se guarda solo con consentimiento, cifrado (AES-256-GCM), con TTL de 72 h, y se borra al resolver; el contacto va en otra tabla, también cifrado. Cada acceso queda en `access_log`.
7. **Proponer regla**: solo con causa COVERAGE_GAP. Valida esquema, cita literal, solapamiento y banco completo sin regresiones. Quien propone no aprueba (lo exige el back y un CHECK en la base). Una regla aprobada entra solo al congelar una versión nueva (`tools/freeze.mjs`).

## Pruebas

```powershell
node rules/validate.mjs --report      # citas literales + SOURCE_GAPS.md
node bench/run.mjs --facts            # reglas con hechos dados
node bench/run.mjs --e2e --fallback   # relatos → extractor de respaldo → reglas
npm run bench:claude                  # relatos → Claude → reglas (requiere la key)
```

## Seguridad

- Rate limit por IP (20/min orientar, 10/min abrir caso, 60/min revisión), cuerpo máximo de 8 KB, solo JSON.
- CSP estricta sin inline, `frame-ancestors 'none'`, nosniff, no-referrer.
- Logs sin cuerpo ni datos personales; códigos e ids ocultos.
- Escucha en 127.0.0.1 salvo `HOST`. Detrás de un proxy: `TRUST_PROXY=1`.
- **El panel de revisión no tiene login (decisión del MVP)**: perfiles sintéticos. Antes de publicarlo hay que agregar un token de acceso o Autenticación Digital.

## Limitaciones

Ver `/api/transparencia` y la página «Cómo funciona». SOURCE_GAP conocidos: línea 123, línea 155, Casa de Justicia, directorio de comisarías e inspecciones, Ley 675 (propiedad horizontal) y la excepción por violencia a la conciliación.
