# Plan · Estadísticas de casos en ClickHouse

Objetivo: darle a MinJusticia un mapa de qué conflictos tiene la gente, dónde y cuándo, **sin guardar a nadie**. Se registra estadística, no personas.

Tiempo estimado: 3 a 4 horas de trabajo, después del paso 1.

## Estado actual (revisado 13-dic-2026)

- Organización «AF's Organization» con un servicio: **«My first service»**, Azure eastus2, encendido, versión 26.6, creado el 12-dic.
- Endpoint HTTPS: `si62l6a6p7.eastus2.azure.clickhouse.cloud:8443`.
- La lista de IP permitidas es `0.0.0.0/0` (cualquiera). Con usuarios de permisos mínimos es aceptable para el hackatón; no usar el usuario `default` desde el código.
- El conector de Claude es solo de lectura: la tabla y los usuarios los crea alguien del equipo en la consola SQL.

## Decisiones

| Tema | Decisión | Por qué |
|---|---|---|
| Cliente | `urllib` contra la interfaz HTTPS de ClickHouse, `FORMAT JSONEachRow` | `chat.py` ya usa solo la biblioteca estándar; no se agrega dependencia |
| Dónde se registra | En `Manejador.do_POST` de `puerta/chat.py`, solo cuando la salida es `tipo == "respuesta"` | Una fila por orientación entregada, no por pregunta intermedia |
| Cómo se envía | Hilo aparte (`threading.Thread(daemon=True)`), timeout de 3 s, errores ignorados | La persona nunca espera ni pierde su respuesta por ClickHouse |
| Municipio | Solo si coincide con la lista de municipios de `datos/sedes.json` (1 420); si no, `"sin dato"` | Hoy el municipio viene del modelo o de texto libre de la persona: podría traer una dirección o un nombre |
| Gráficas | Script que exporta un JSON agregado; el front lo lee. Sin endpoint de consulta en vivo | El navegador nunca tiene credenciales de ClickHouse |
| Datos de prueba | Columna `origen` (`real` / `prueba`) | Separa la siembra de la demo de los casos reales, en cualquier consulta |

## Paso 1 · Equipo (15 min) — bloquea todo lo demás

1. En la consola SQL del servicio, crear la tabla (paso 2) y dos usuarios:
   ```sql
   CREATE USER puerta_escribe IDENTIFIED BY '<clave larga>';
   GRANT INSERT ON default.casos TO puerta_escribe;
   CREATE USER puerta_lee IDENTIFIED BY '<otra clave>';
   GRANT SELECT ON default.casos TO puerta_lee;
   ```
2. Guardar en `memecorp/.env` (nunca en el chat ni en git):
   ```
   CLICKHOUSE_URL=https://si62l6a6p7.eastus2.azure.clickhouse.cloud:8443
   CLICKHOUSE_ESCRIBE=puerta_escribe:<clave>
   CLICKHOUSE_LEE=puerta_lee:<clave>
   ```
   Confirmar que `.env` está en `.gitignore` y que `deploy/systemd` carga ese archivo en el servidor.
3. Aprobar el texto del aviso (paso 4).

## Paso 2 · Tabla (10 min)

```sql
CREATE TABLE default.casos (
  hora        DateTime,                  -- redondeada a la hora, zona America/Bogota
  municipio   LowCardinality(String),    -- de la lista de sedes, o 'sin dato'
  tramite     LowCardinality(String),    -- id del catálogo, o remitir_persona
  tipo_sede   LowCardinality(String),    -- comisaria, inspeccion, consultorio_juridico…
  riesgo      LowCardinality(String),    -- '', vida, menor, peligro
  menor       LowCardinality(String),    -- si, no, nose
  certeza     LowCardinality(String),    -- alta, media, baja
  remitido    UInt8,
  preguntas   UInt8,                     -- cuántas preguntas contestó antes de la respuesta
  eligio_otra UInt8,                     -- eligió en «¿te refieres a…?»
  generado_por LowCardinality(String),   -- modelo o plantilla
  segundos    Float32,
  version     LowCardinality(String),
  origen      LowCardinality(String)     -- real o prueba
) ENGINE = MergeTree ORDER BY (hora, municipio, tramite);
```

Nunca: relato, resumen (`entendimos`), coordenadas, dirección, IP, user-agent, ni ningún identificador de sesión.

## Paso 3 · Registro en `puerta/chat.py` (45 min)

- Función nueva `fila_caso(peticion, salida, segundos)` que arma la fila **solo con campos de la lista blanca** del paso 2. Toma `tramite`, `tipo_sede`, `tipo_riesgo`, `es_menor`, `certeza`, `remite`, `generado_por` y `municipio` de la salida de `responder()`; `preguntas` sale de `len(respuestas)` sin contar `tramite`; `eligio_otra` sale de si `"tramite"` vino en las respuestas.
- `municipio`: se normaliza con `municipio_base()`, que ya existe, y se acepta solo si está en el conjunto de municipios de `sedes.json`, cargado una vez al arrancar.
- `registrar(fila)`: si `CLICKHOUSE_URL` no está definido, no hace nada. Si está, envía un POST a `…/?query=INSERT INTO casos FORMAT JSONEachRow` con autenticación básica, en un hilo daemon y con timeout de 3 s. Ante cualquier error imprime solo el tipo de error, como el resto del archivo.
- En `do_POST`, medir el tiempo de `responder()` y, si `tipo == "respuesta"`, llamar a `registrar`. `/v1/entender` no registra nada: es para la evaluación.
- `version`: variable `VERSION_MODELO` (por defecto, el nombre del modelo de Qwen).
- **Tests** en `puerta/test_chat.py`:
  1. La fila de un caso con relato, dirección y coordenadas no contiene el relato, ni `entendimos`, ni `lat`/`lon`. Se comprueba con las claves exactas y buscando el texto del relato en `json.dumps(fila)`.
  2. Un municipio inventado («calle 45 #12-30») queda como `sin dato`.
  3. Sin `CLICKHOUSE_URL`, `registrar` no abre conexión.
  4. La hora queda redondeada (minutos y segundos en 0).

Límite conocido: el chat no tiene sesión, así que si la persona pide otra opción se cuentan dos filas. Se marca con `eligio_otra` y no se arregla, porque guardar un id de sesión es justo lo que no queremos.

## Paso 4 · Aviso y transparencia (20 min)

- `front/js/vistas/puerta.js`, en `saludo()`: una línea visible bajo el saludo: «Guardamos solo estadísticas sin datos tuyos: tipo de problema, municipio y hora. Nunca lo que escribes».
- `docs/oficial/03-datos-personales.md` y `01-ficha-transparencia-algoritmica.md`: qué se guarda, qué no, dónde (ClickHouse Cloud, Azure, EE. UU.), por cuánto tiempo y la regla de menos de 5. Ojo: los datos quedan fuera de Colombia, y eso hay que declararlo (Ley 1581, transferencia internacional).
- `docs/ARQUITECTURA.md`: la «base analítica» deja de ser opcional y queda ClickHouse.
- Retención: `ALTER TABLE casos MODIFY TTL hora + INTERVAL 2 YEAR`, o el plazo que decida el equipo.

## Paso 5 · Tablero (60 min)

- `puerta/estadisticas.py`: se conecta con el usuario `puerta_lee`, corre las consultas y escribe `front/datos/estadisticas.json`. **La regla de protección se aplica en SQL**, antes de salir de ClickHouse: todo grupo con `count() < 5` se publica como `"menos de 5"` y sin su número.
  1. Casos por municipio y trámite.
  2. Horas pico por tipo de conflicto (día de la semana × hora).
  3. Porcentaje remitido por trámite: dónde duda el sistema.
  4. Municipios con casos y sin sede del tipo recomendado, cruzando con `sedes.json`.
- Vista `#/estadisticas` en el front (`front/js/vistas/estadisticas.js` y una entrada en `MENU` de `app.js`): 3 o 4 gráficas con SVG simple, sin librería nueva, y la leyenda «Datos de prueba» mientras `origen = 'prueba'`.
- Si no da el tiempo: capturas de la consola de ClickHouse para el video del pitch.

## Paso 6 · Datos para la demo (20 min)

- `evaluar_chat.py` usa `/v1/entender`, que no registra nada. Agregar la opción `--sembrar` para que, al terminar, inserte una fila por caso del CSV con `origen='prueba'`, el trámite obtenido, un municipio de Cundinamarca o Bogotá repartido al azar y horas repartidas en la última semana.
- En el pitch decirlo tal cual: «son casos de prueba; con uso real, el mismo tablero se llena solo».

## Orden y reparto

1. Paso 1 (equipo). Sin las claves en `.env` no se puede probar nada de punta a punta.
2. Pasos 2 y 3 (Claude, son unas 60 líneas con tests: se hacen directo, sin cascada).
3. Pasos 4, 5 y 6 en paralelo: el 5 y el 6 se pueden delegar (archivos separados); el 4 lo revisa el equipo por el texto legal.

## Criterios de terminado

- `python -m pytest puerta/test_chat.py` pasa, con los 4 tests nuevos.
- Una consulta real en el chat aparece en `casos` en menos de 10 s, y `SELECT * FROM casos ORDER BY hora DESC LIMIT 1` no muestra ningún texto libre.
- Con ClickHouse apagado o la clave mal escrita, el chat responde igual y sin demora.
- `estadisticas.json` no tiene ningún grupo con número menor a 5.
- El aviso se ve en el saludo y los documentos oficiales están actualizados.

## Datos oficiales (tabla `casos_oficiales`)

`puerta/cargar_oficiales.py` carga totales agregados de datos.gov.co; nunca filas de personas. Tabla en `puerta/casos_oficiales.sql`. Recargar es seguro: consultar siempre con `FINAL`.

| Conjunto | Fuente | Mide | Período | Hora |
|---|---|---|---|---|
| `vuyt-mqpw` | Policía | Denuncias de violencia intrafamiliar | 2024 a 2026 | Solo fecha |
| `fpe5-yrmw` | Policía | Delitos sexuales (menor de edad → `derechos_menor_icbf`) | 2024 a 2026 | Solo fecha |
| `ers2-kerr` | Medicina Legal | Exámenes por violencia intrafamiliar | 2022 a 2024 | Día y rango de 3 h |
| `hyqu-diue` | Medicina Legal | Exámenes por presunto delito sexual | 2022 a 2024 | Día y rango de 3 h |
| `4rxi-8m8d` | Policía | Hurto a personas, todas las modalidades (no solo celulares) | 2024 a 2026 | Solo fecha |
| `xm4c-2rks` | MinJusticia SICAAC | Solicitudes de conciliación por tema | 2018 a 2025 | Solo año |
| `3mr9-57sy` | Policía RNMC | Comparendos por riñas y ruido | Sin fecha | No |

Cada fuente mide algo distinto: no se suman entre sí. El mapeo a trámites del chat es aproximado y la categoría original queda en `detalle`.
