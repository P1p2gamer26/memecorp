# ¿A qué puerta toco? · V2

**El modelo entiende, las reglas deciden, los humanos validan y las pruebas verifican.** El modelo de lenguaje nunca elige la autoridad ni crea reglas activas.

**Regla: el único modelo de Claude del proyecto es `claude-haiku-5-5` (Claude Haiku 5.5),** en local, CI y Render. No se cambia sin acuerdo del equipo; detalle en [MODELOS.md](../MODELOS.md). El extractor no envía `fallbacks` (Haiku 5.5 no tiene respaldo de modelo en el servidor): si Claude rechaza o falla, entra el extractor por palabras clave.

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
2. **Compuerta** (`engine/decide2.mjs` para rulesets 2.x; `engine/decide.mjs` queda para reproducir decisiones 1.x, y `engine/index.mjs` elige por versión): un hecho bajo el umbral cuenta como desconocido (la violencia usa un umbral menor). Hasta 5 preguntas en toda la conversación, una por turno, nunca repetidas («No sé» cuenta); primero se pregunta de qué se trata (tema, rol, subtema). Si al final falta un dato que decide la puerta, se remite a una persona sin nombrar autoridad.
3. **Reglas** (`rules/rulesets/2.0.0.json`, creado con `tools/migrate-rules-2.mjs` desde motor-reglas 2.0.0 · normas 1.1.0): las 39 reglas activas, en orden total de prioridad, violencia primero. Sin «por qué» ni «paso previo»: la respuesta es la puerta y la hoja de ruta, y cada paso lleva su cita textual (el validador rechaza un paso sin cita). Solo corren las `approved`. 1.0.0 y 1.0.1 siguen archivadas para el replay.
4. **Fuentes** (`sources/SRC-xxx.md`, `sources/index.json`): 23 fuentes oficiales con URL y fecha. `node rules/validate.mjs` rechaza el ruleset si una cita no aparece literal en el artículo citado, o si su hash no coincide con `rules/changelog.json`.
5. **Registro** (`audit/`): cada decisión va a `decision_log` con prevHash/hash. La app no tiene UPDATE/DELETE y un trigger frena incluso al dueño. `GET /api/decisiones/:id/verificar` recorre la cadena y hace replay (reproduce el motor, no la extracción).
6. **Revisión humana** (`review/`): código PTA-XXXX-XX, ETA, canal y alternativa presencial. El relato se guarda solo con consentimiento, cifrado (AES-256-GCM), con TTL de 72 h, y se borra al resolver; el contacto va en otra tabla, también cifrado. Cada acceso queda en `access_log`.
7. **Proponer regla**: solo con causa COVERAGE_GAP. Valida esquema, cita literal, solapamiento y banco completo sin regresiones. Quien propone no aprueba (lo exige el back y un CHECK en la base). Una regla aprobada entra solo al congelar una versión nueva (`tools/freeze.mjs`).

## Pantalla de la persona

`v2/front/` solo muestra lo que responde el motor; no decide nada.

- **Menú:** «Orientarme», «Consultar mi caso» y «Estadísticas» siempre a la vista. «Cómo funciona», «Panel de confianza» y «Panel de revisión» van en el desplegable «Transparencia y equipo» (también en el pie).
- **Portada (`#/`, `front/js/vistas/inicio.js`):** la misma de la V1. Tiene título, cuadro para contar el problema, 4 ejemplos, la calle con las 5 puertas del reto (`front/js/puertas.js`) y el andén, con el Palacio de Justicia en ASCII de fondo (`palacio.js`). Al tocar una puerta, esta se abre y el andén dice qué atiende. Si el motor la tiene, muestra también el sello de la norma que la respalda (`GET /api/puertas`, con las normas de las reglas `si` de `bench/mapa-puertas-v1.json`; equidad no está en el mapa). Lo que se escribe en la portada pasa al chat por `sessionStorage` y se envía solo.
- **Conversación (`#/puerta`, menú «Orientarme»):** una frase, un ejemplo y un cuadro de texto. La explicación de privacidad está plegada en «Qué pasa con lo que escribes».
- **Preguntas:** cada una dice «Pregunta N de máximo M» (M sale de `questionsLeft`). «No sé» va aparte. El motor no deja responder dos veces el mismo turno, así que corregir significa volver a contar el caso: el relato queda precargado en el cuadro.
- **Respuesta:** puerta (con «Antes» y «Si no hay acuerdo» cuando aplica) → «Qué hacer», en pasos numerados, cada uno con su **sello de la norma** (pastilla siempre visible: ley · artículo · +N · ✓; al tocarla abre la ficha con la cita literal y el enlace al texto oficial) → conciliación (destacada solo si es obligatoria; cumplida o exenta queda como nota gris) → Imprimir, Copiar la hoja de ruta y Contar otro caso. Bajo la puerta, una línea discreta: «Respaldado por N citas de M normas oficiales, verificadas palabra por palabra». El agente del chat tiene cara: el personaje de la puerta (`front/img/`) va junto a la primera burbuja de cada grupo del sistema (por CSS, sin cambiar la estructura de las burbujas) y en la bienvenida. El sello y la ficha viven en `front/js/citas.js` y se usan igual en «Consultar mi caso», «Cómo funciona» y el revisor. Tipografía: 6 tamaños con nombre en `css/estilos.css` (`--t-meta` 14 px … `--t-display`) y 4 pesos (400 texto, 600 lo que se toca, 800 títulos, 900 marca); lo secundario va en gris y plegado. Al final, plegados: «Por qué te dimos esta respuesta» (hechos entendidos y la norma de la puerta) y «Datos técnicos y verificación» (regla, versión, extractor, tiempo y el botón «Verificar esta decisión»). Si hay riesgo, el bloque «Primero, tu seguridad» va antes y es lo primero que se ve.
- **Imprimir:** sale solo la hoja de ruta, con las normas desplegadas y sus URL.
- **Abrir caso:** el campo de contacto cambia según el canal y se valida antes de enviar (teléfono con al menos 7 dígitos o correo). El código se puede copiar.
- **Consultar mi caso:** acepta el código con o sin guiones y en minúsculas, y muestra el estado como línea de tiempo (recibido → en revisión → resuelto o remitido).
- Las etiquetas en español de hechos, estados y canales están en `front/js/etiquetas.js`. Las usan la conversación, «Consultar mi caso», el revisor y «Cómo funciona».

## Estadísticas

`#/estadisticas` es la vista de la V1, portada sin cambios de contenido: cifras, mapa por municipio, trámites, calor día/hora (todos o violencia y riesgo), señales de riesgo y oficinas faltantes. La sirve `GET /api/estadisticas` (`stats/estadisticas.mjs`), que traduce a Node las 6 consultas de `puerta/chat.py`:
- **Fuente:** tabla `casos` de ClickHouse, que son los casos de la V1. La V2 no escribe allí, así que sus casos no se suman. Queda pendiente si se quieren sumar.
- **Credencial:** solo lectura, con las variables `CLICKHOUSE_URL` y `CLICKHOUSE_LEE`. Sin ellas, el endpoint responde 503 y la vista dice «no disponible».
- **Privacidad:** todo grupo con menos de 5 casos sale como null («menos de 5») y los conteos se redondean a múltiplos de 5.
- **Caché:** 5 minutos. Si ClickHouse falla, sirve lo último que tenga.
- **Coordenadas, títulos y sedes:** salen de `stats/estadisticas-base.json`. Render solo despliega `v2/`, así que se genera desde la raíz con `python3 v2/tools/build-estadisticas-base.py` (Python 3.12 o más nuevo), que usa las mismas funciones de la V1. Hay que volver a generarlo si cambian `puerta/datos/sedes.json` o `puerta/tramites/`.

## Panel de confianza

`#/panel` (menú «Panel de confianza»). Lo calcula `audit/kpis.mjs` y lo entrega `GET /api/panel` (y `/api/panel/recientes` para elegir una decisión que verificar). Sale de `decision_log`, `cases`, `access_log`, `rule_drafts`, `bench/results/*.json` y el ruleset cargado; caché de 30 s. El panel abre con un índice. «Verifícalo tú» y el camino de una decisión comparten selector, y el flujo de una consulta queda plegado debajo. Solo agregados: sin relatos, contactos ni códigos de caso, y los conteos menores de 5 salen como «<5». Los indicadores con meta (acierto ≥ 90 %, normas inventadas 0, citas 100 %, replay 100 %, p95 < 120 s) se marcan en verde o ámbar según la última medición; si no cumplen, se muestran así y no se ajusta la meta. No mide satisfacción de la persona (no se guarda).

**Flujo y camino.** La misma página trae el flujo de una consulta (`GET /api/panel/flujo`, con los umbrales de las reglas vigentes) y el «camino» de una decisión: `GET /api/decisiones/:id/camino` vuelve a ejecutar el motor 2.x con los hechos registrados y devuelve las reglas revisadas, en orden, hasta la que decidió (`audit/arbol.mjs`, dibujado en `front/js/vistas/arbol.js`). No se guarda nada nuevo. Solo muestra nombres de hechos, si se usaron y valores categóricos (tema, rol, sí/no); montos y municipio salen como «informado». Las decisiones del motor 1.x no guardaron ese recorrido y muestran un aviso. No hay árbol de las reglas: se quitó por exceso de información; las reglas completas están en «Cómo funciona».

## Pruebas

```powershell
node rules/validate.mjs --report      # citas literales + SOURCE_GAPS.md
node bench/run.mjs --facts            # reglas con hechos dados
node bench/run.mjs --e2e --fallback   # relatos → extractor de respaldo → reglas
npm run bench:claude                  # relatos → Claude → reglas (requiere la key)
# Un caso con `e2e: false` solo se mide con hechos dados; `expectedE2e` y `answers` ajustan la expectativa de la corrida con modelo.
node bench/ciego.mjs --fallback       # set ciego real (78 casos), solo agregados; sin --fallback usa Claude
node bench/ciego.mjs --conjunto desarrollo --detalle   # la otra mitad de los relatos reales, caso por caso: la única para diagnosticar
```

`run.mjs` reporta además `wrongAnswer`: el % de casos en que la persona recibe una puerta (`ANSWER`) y es la equivocada. Es la métrica de seguridad, peor que remitir a una persona.

**Set ciego** (`bench/ciego.mjs`): relatos reales anonimizados de `puerta/casos_reales/reales.csv` (`conjunto=ciego`), etiquetados con la puerta de la V1. La puerta de la V2 se compara con `bench/mapa-puertas-v1.json`, armado solo con las reglas (`si`: misma puerta; `pendiente_juridico`: cuenta como «discutible»). Las preguntas se contestan «no sé». Imprime y guarda (`bench/results-ciego/`, fuera de lo que lee el panel) solo agregados. **Nadie que ajuste reglas o prompt lee esos relatos**, y ningún fallo del ciego se usa para corregir: para eso está el conjunto `desarrollo`.

## Seguridad

- Rate limit por IP (20/min orientar, 10/min abrir caso, 60/min revisión), cuerpo máximo de 8 KB, solo JSON.
- CSP estricta sin inline, `frame-ancestors 'none'`, nosniff, no-referrer.
- Logs sin cuerpo ni datos personales; códigos e ids ocultos.
- Escucha en 127.0.0.1 salvo `HOST`. Detrás de un proxy: `TRUST_PROXY=1`.
- **El panel de revisión no tiene login (decisión del MVP)**: perfiles sintéticos. Antes de publicarlo hay que agregar un token de acceso o Autenticación Digital.

## Limitaciones

Ver `/api/transparencia` y la página «Cómo funciona». SOURCE_GAP conocidos: línea 123, línea 155, Casa de Justicia, directorio de comisarías e inspecciones, Ley 675 (propiedad horizontal) y la excepción por violencia a la conciliación.
