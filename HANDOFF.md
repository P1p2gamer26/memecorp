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
- **Documentación viva:** ver sección 8.

## 7. Estado y pendientes
- Última medición (verificada 13 dic 2026, rama `v2`, commit c6431ca, solo reglas): integración 9/9; 50/50 del equipo, 30/30 nuevos, 19/20 relatos coloquiales (falla D-10, préstamo por Nequi: sale `remitir_persona`, se esperaba `deuda_declarativa`). La primera medición de los coloquiales fue 5/20: **los 100 % no prueban generalización** (reglas escritas viendo los casos). Decirlo así en el pitch.
- **V2, banco de 2.0.0 con `claude-haiku-5-5` (13 dic 2026, commit 8938f5a, rama `v2`):** relatos → modelo → reglas **93,3 % (84/90)**, normas inventadas 0, p95 3,75 s; reglas con hechos dados 65/65. Antes de corregir etiquetas daba 87 % (80/92). Fallan 6: R-19 y MR-18 (prioridad de `FINANCIERO` frente a `DEUDA_*`, requiere revisión jurídica), R-02, R-25, R-28 y MR-46 (prompt de extracción). Las etiquetas de R-23, MR-44 y MR-09 se cambiaron y están pendientes de visto bueno jurídico: el número sube en parte por eso. La medición con Opus de antes ya no está en el repo.
- **Despliegue de la V2: manual, por la API de Render.** Servicio `memecorp-v2`, rama `v2`, URL https://memecorp-v2.onrender.com. Un push a `v2` no publica nada: después de subir el commit hay que lanzar el despliegue (herramienta `trigger_deploy` de Render) y comprobar que quede `live`. `render.yaml` todavía dice `autoDeploy: true`; no coincide con cómo se despliega en la práctica.
- Croma no tiene comisarías, inspecciones de policía, casas de justicia ni centros de conciliación: esas puertas salen con `fuente = fuera_de_croma` (fuentes: datos.gov.co / MinJusticia).
- Pendiente: revisar la rama remota `propuesta/front-hub-justicia`, revisar si hay trabajo en la rama `v2` no reflejado en `docs/COMO_FUNCIONA.md`.
- Para cerrar la entrega: video de 2 min, link público del prototipo (hoy ngrok; Render para V2), post en redes, lista de verificación en `docs/oficial/`.

## 8. Regla de documentación (obligatoria)
Todo cambio nuevo deja su documentación **en el mismo trabajo**, para que un resumen, pitch o explicación de cómo funciona la app salga siempre de documentos al día. Ver el detalle y la lista de qué archivo tocar según el tipo de cambio en [CLAUDE.md](CLAUDE.md) y el registro en [CHANGELOG_DOCS.md](CHANGELOG_DOCS.md).
