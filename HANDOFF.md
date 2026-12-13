# Handoff · «¿A qué puerta toco?» (MemeCorp · GovTech Hackathon 2026 · Track Justicia)

Última actualización: 13 dic 2026. **Al cambiar algo, actualiza este archivo y la documentación que toque** (ver [CLAUDE.md](CLAUDE.md), regla «Documentación viva»).

> Pruebas verificadas el 13 dic 2026 en la rama `v2`, commit c6431ca (con cambios locales sin commit en CLAUDE.md y v2/bench/results). `git pull` no trajo cambios a esta rama; llegó una rama remota nueva `propuesta/front-hub-justicia` sin revisar.

## 1. Qué es
Prototipo (no es sitio oficial del Estado). La persona cuenta su problema con sus palabras y en menos de 2 min sabe a qué autoridad ir, por qué, con qué norma citada, qué llevar y dónde queda la sede. Si no hay certeza, la remite a una persona. **Orienta, no asesora.** Incluye además el reto «Mis procesos al día» (Rama Judicial) con datos inventados.

Principio de diseño: **el modelo entiende, las reglas deciden, los humanos validan y las pruebas verifican.** El modelo nunca elige la autoridad ni crea reglas.

## 2. Entrega del hackathon
- Video ≤ 2 min (pitch + demo) + link del prototipo + post en LinkedIn/X etiquetando a Croma y Colombia Tech.
- Cierre: planear para **domingo 9:50 a. m.** (otra página dice 13:00).
- Criterios: Pertinencia 30 %, Viabilidad 25 %, Impacto 25 %, Ejecución 20 %.
- Jurados Justicia: Gabriel López de la Ossa (MinJusticia), Johanna Sandoval (Rama Judicial).

## 3. Mapa del proyecto
Carpeta de trabajo: `puertas-dev/`.

| Qué | Dónde |
|---|---|
| Repo (clon de github.com/P1p2gamer26/memecorp, rama `main`) | `memecorp/` |
| V1: front estático + reglas locales | `memecorp/front/`, `puerta/`, `pruebas/` |
| V2: Claude extrae hechos, motor de reglas, Postgres, panel de revisión | `memecorp/v2/` (Render: servicio `memecorp-v2`, rama git `v2`) |
| Panel de confianza (KPIs, flujo y camino de una decisión) | `#/panel` en la V2; `v2/audit/kpis.mjs`, `v2/audit/arbol.mjs`, `v2/front/js/vistas/panel.js` |
| Motor de reglas versionado (hechos → ruta con cita) | `motor-reglas/` (`motor.mjs`, `reglas.json`, `normas.json`, `VERSIONES.md`) |
| Cómo funciona + diagrama | `memecorp/docs/COMO_FUNCIONA.md`, `docs/ARQUITECTURA.md` |
| Documentos oficiales (transparencia, impacto, datos personales, accesibilidad, normas) | `memecorp/docs/oficial/` |
| Contexto del hackatón y novedades | `CONTEXTO.md`, `NOVEDADES.md` |
| Modelo, secretos, despliegue | `MODELOS.md`, `SECRETOS.md`, `DESPLIEGUE.md` |

## 4. Cómo correrlo
```powershell
node memecorp/front/servidor.mjs        # V1 → http://localhost:4173 (Node 18+, sin dependencias)
```
Tablero de procesos: entrar con «Abogado de prueba 1». Preview configurado en `.claude/launch.json` (`hub-justicia`, `v2-panel`).

V2 (Node 20+, PostgreSQL 17 local): `cd memecorp/v2; npm install; npm run db:setup; npm start` → http://127.0.0.1:4174. Secretos en `v2/.env.local` (no se sube). Sin `ANTHROPIC_API_KEY` usa el extractor por palabras clave (lo dice en la respuesta).

Pruebas (desde `memecorp/`): `node pruebas/integracion.mjs` (9 pruebas) y `node pruebas/evaluar.mjs` (con `--api <url> --min 0.85` para medir el agente). Motor de reglas: `node motor-reglas/test.mjs`.

## 5. Cómo decide el motor (resumen para pitch)
1. El relato se anonimiza (sin teléfonos, cédulas, correos) y se detecta peligro → líneas 123/155/141/106 sin enviar el relato a la red.
2. Claude Haiku 5.5 extrae **hechos** tipados con confianza (JSON Schema con enums; el relato va como dato, defensa contra prompt injection). Respaldo: palabras clave.
3. `motor.mjs` aplica `reglas.json` por prioridad (violencia > entidad pública > salud > alimentos > convivencia > arriendo > deuda > consumo > laboral). Gana la primera regla que cumple todo su `cuando`.
4. Cada paso de la ruta lleva **cita textual** de la ley, verificada contra el texto oficial guardado. Cada regla lleva su ley (`leyes`).
5. Máximo **5 preguntas** en toda la conversación (2 por ronda); nunca se repite una. Si faltan datos que deciden la puerta, o la confianza < 0,6, o no hay regla (`SIN_REGLA`): **se remite a una persona sin nombrar autoridad.** A la persona solo se le dice que se conecta con un humano, sin mencionar reglas.
6. Contactos (teléfono, denuncia en línea) se consultan al responder (SIGEP + .gov.co), con caché diaria.
7. Jueces por cuantía en SMMLV (SMMLV 2026 = 1.750.905): civil ≤40 pequeñas causas, ≤150 municipal, >150 circuito; laboral ≤20 pequeñas causas.

## 6. Reglas del proyecto (decisiones tomadas)
- **Fuentes oficiales únicamente:** APIs de Croma, Secretaría del Senado, funcionpublica.gov.co; enlaces y teléfonos solo de páginas .gov.co guardadas como evidencia. Cada afirmación con ancla textual. Nunca inventar norma, artículo ni autoridad. Cuando llega una fuente nueva, se crean reglas nuevas a partir de ella.
- **Reglas y ley versionadas, cambios a mano** (`motor-reglas/VERSIONES.md`): el motor no carga si algo cambió sin subir versión; no consulta Croma al vuelo.
- **Modelo único:** `claude-haiku-5-5` en local, CI y Render; sin fallbacks de modelo.
- **Neon solo capa gratuita** (proyecto `puertas-dev`, una rama `pruebas`). Nunca subir de plan ni generar costo.
- **Secretos fuera del repo.** Sin datos personales ni radicados reales en el repo.
- **Git:** `git pull` antes de cambiar; correr las dos pruebas después; **no hacer push a `main` sin preguntar.**
- **Sin indexar a propósito:** la V2 lleva `noindex` porque es un prototipo y no un sitio oficial. Solo tiene metadatos para compartir el enlace (Open Graph, canonical y descripción por vista); sin sitemap ni robots.txt.
- **Diseño:** solo se destacan la puerta, los pasos y el sello de la norma, y la alerta de seguridad cuando aplica. Lo demás va en gris y plegado. Tipografía de 6 tamaños con nombre (mínimo 14 px) y 4 pesos.
- **Estadísticas de la V2:** salen del ClickHouse de la V1, en solo lectura (decisión del equipo, 13 dic 2026). Muestran los casos de la V1; los de la V2 (Neon) todavía no se suman.
- **Documentación viva:** ver sección 8.

## 7. Estado y pendientes
- Última medición (verificada 13 dic 2026, rama `v2`, commit c6431ca, solo reglas): integración 9/9; 50/50 del equipo, 30/30 nuevos, 19/20 relatos coloquiales (falla D-10, préstamo por Nequi: sale `remitir_persona`, se esperaba `deuda_declarativa`). La primera medición de los coloquiales fue 5/20: **los 100 % no prueban generalización** (reglas escritas viendo los casos). Decirlo así en el pitch.
- **V2, banco de 2.0.0 con `claude-haiku-5-5` (13 dic 2026, commit 8938f5a, rama `v2`):** relatos → modelo → reglas **93,3 % (84/90)**, normas inventadas 0, p95 3,75 s; reglas con hechos dados 65/65. Antes de corregir etiquetas daba 87 % (80/92). Fallan 6: R-19 y MR-18 (prioridad de `FINANCIERO` frente a `DEUDA_*`, requiere revisión jurídica), R-02, R-25, R-28 y MR-46 (prompt de extracción). Las etiquetas de R-23, MR-44 y MR-09 se cambiaron y están pendientes de visto bueno jurídico: el número sube en parte por eso. La medición con Opus de antes ya no está en el repo.
- **Misma corrida, mirando qué falla (13 dic 2026, medido en esta copia, que no es repo git, así que no hay commit verificable):** el respaldo por palabras clave, sobre los mismos 90 relatos, da **94,4 % (85/90)**, más que Haiku (84/90). El resultado guardado antes (90,2 %, 92 casos) era de antes de corregir las etiquetas. Métrica nueva `wrongAnswer` (puerta equivocada entregada con seguridad, no remitida): Haiku 5/90 (MR-18, R-02, R-19, R-25, R-28), respaldo 1/90 (MR-45). **En este banco (escrito por el equipo) no se ve que el modelo aporte; en el set ciego real sí (abajo).**
- **Set ciego real (13 dic 2026, `node v2/bench/ciego.mjs --fallback`):** 78 relatos reales anonimizados (`puerta/casos_reales/reales.csv`, `conjunto=ciego`), etiquetados con la puerta de la V1 antes de las reglas de la V2 y comparados con el mapa `v2/bench/mapa-puertas-v1.json` (hecho antes de correr, pendiente de visto bueno jurídico). Con palabras clave: **correcta 29,5 % (23/78)**, 59 % de las respondidas; puerta equivocada entregada 12,8 % (10/78); remitidas a persona 50 % (39, todas por `MISSING_FACTS`); discutibles 6; normas inventadas 0. La remisión está inflada porque la simulación contesta «no sé» a cada pregunta. **Con `claude-haiku-5-5` (13 dic 2026, mismos 78 casos, 0 caídas al respaldo, p95 3,5 s): correcta 50 % (39/78)**, 73,6 % de las respondidas; puerta equivocada entregada 9 % (7/78); remitidas 32,1 % (25: 19 `MISSING_FACTS`, 4 `LOW_CONFIDENCE`, 2 `NO_RULE`); discutibles 7; normas inventadas 0. **Con relatos reales, el modelo sube el acierto de 29,5 % a 50 % y baja las remisiones de 50 % a 32 % frente a las palabras clave.** Puntos débiles: deudas y conciliación (1/11 correctas en `centro_conciliacion`, en parte por el mapa conciliación frente a juez, que debe decidir un abogado), superintendencias (8/17; la V2 solo cubre SIC y Superfinanciera), juez (3/8) y notaría (2/7). Lectura para el pitch: con relatos reales, el sistema acierta la puerta en la mitad de los casos, remite a una persona en un tercio, se equivoca con seguridad en 1 de cada 11 y no inventa normas. La cifra del 93 % es del banco del equipo y no se debe presentar como acierto con personas reales.
- **Prompt de extracción: `financiero` acotado (13 dic 2026, `v2/engine/extract.mjs`; reglas sin cambios).** Antes, toda deuda con un banco salía `financiero` y caía en `FINANCIERO` (Superfinanciera), aunque la persona solo debiera o la estuvieran demandando. Ahora `financiero` es solo un reclamo contra la entidad por algo que hizo. Se diagnosticó **solo con el conjunto `desarrollo`**; el ciego se corrió una vez al final. Resultados con `claude-haiku-5-5`:
  - Banco del equipo: **95,6 % (86/90)**, antes 93,3 %. Puerta equivocada entregada 2/90 (R-25, R-28), antes 5. Se arreglan R-19, MR-18 y R-02. Falla además R-15 (amenaza con machete: remite en vez de responder; sale del lado seguro).
  - Set ciego: correcta **51,3 % (40/78)**, 80 % de las respondidas; equivocada **6,4 % (5/78)**, antes 9 %; remitidas 35,9 %, de las cuales 9 son solo por falta del monto.
  - Haiku no da la misma salida en cada corrida: en `desarrollo` cambiaron unos 4 casos que no tenían que ver con el cambio. Diferencias de 1 o 2 casos son ruido.
  - **Deudas y conciliación siguen en 0/11 correctas en el ciego** (9 remitidas, 2 equivocadas). Lo que queda no es del prompt: el motor remite cuando no sabe el monto (que decide el juez) o si ya hay demanda, y la simulación contesta «no sé». **Decisión pendiente del equipo y de un abogado:** si en reglas civiles por cuantía con conciliación previa (`DEUDA_SIN_TITULO`, `ARRIENDO_OTROS`, etc.) se responde con el paso de conciliación y la tabla de jueces por monto en vez de remitir.
- **Despliegue de la V2: manual, por la API de Render.** Servicio `memecorp-v2`, rama `v2`, URL https://memecorp-v2.onrender.com. Un push a `v2` no publica nada: después de subir el commit hay que lanzar el despliegue (herramienta `trigger_deploy` de Render) y comprobar que quede `live`. `render.yaml` todavía dice `autoDeploy: true`; no coincide con cómo se despliega en la práctica.
- **Pendiente (13 dic 2026):** cargar `CLICKHOUSE_URL` y `CLICKHOUSE_LEE` (solo lectura) en Render para la pestaña Estadísticas de la V2. Sin ellas, la pestaña dice «no disponible». No se ha probado contra el ClickHouse real; solo con uno falso en local.
- Croma no tiene comisarías, inspecciones de policía, casas de justicia ni centros de conciliación: esas puertas salen con `fuente = fuera_de_croma` (fuentes: datos.gov.co / MinJusticia).
- Pendiente: revisar la rama remota `propuesta/front-hub-justicia`, revisar si hay trabajo en la rama `v2` no reflejado en `docs/COMO_FUNCIONA.md`.
- Para cerrar la entrega: video de 2 min, link público del prototipo (hoy ngrok; Render para V2), post en redes, lista de verificación en `docs/oficial/`.

## 8. Regla de documentación (obligatoria)
Todo cambio nuevo deja su documentación **en el mismo trabajo**, para que un resumen, pitch o explicación de cómo funciona la app salga siempre de documentos al día. Ver el detalle y la lista de qué archivo tocar según el tipo de cambio en [CLAUDE.md](CLAUDE.md) y el registro en [CHANGELOG_DOCS.md](CHANGELOG_DOCS.md).
