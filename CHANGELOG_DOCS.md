# Registro de cambios documentados

Una línea por cambio, lo más nuevo arriba. Sirve para sacar resúmenes y pitch sin releer el código. Formato: `fecha · qué cambió · para la persona/jurado · documentos actualizados`.

| Fecha | Cambio | Qué significa para el usuario/jurado | Documentos actualizados |
|---|---|---|---|
| 2026-12-13 | Se despliega la V2 (commit 8938f5a) en Render. Se documenta que el despliegue es manual, por la API de Render, y que un push a `v2` no publica | Quien publique no debe asumir que el push basta | HANDOFF.md |
| 2026-12-13 | Guion del video de 2 min (solo texto): campo con foro de abogados, agente + motor de reglas determinista, dos casos, panel del asesor | El equipo graba con un texto único alineado con el HANDOFF | docs/PITCH_VIDEO.md |
| 2026-12-13 | Panel de confianza: flujo de una consulta y «camino» de una decisión (`GET /api/panel/flujo`, `GET /api/decisiones/:id/camino`). Se probó un árbol de las 38 reglas y se quitó por exceso de información | El jurado ve cómo se llega de un relato a una autoridad y cuáles reglas se revisaron. El camino se recalcula con el replay y no expone montos, municipio ni relato | v2/README.md |
| 2026-12-13 | Banco con Haiku 5.5: se corrigen 3 etiquetas viejas (R-23, MR-44, MR-09), MR-17 acepta cualquier primera pregunta válida y MR-58/MR-65 salen de la corrida con modelo (`e2e: false`). Corrida con modelo 93,3 % (84/90); con hechos dados 65/65. 6 fallos pendientes (reglas: R-19, MR-18; prompt: R-02, R-25, R-28, MR-46) | La cifra sube en parte por corregir etiquetas con los mismos casos: no prueba generalización. Etiquetas nuevas pendientes de visto bueno jurídico | HANDOFF.md, v2/README.md |
| 2026-12-13 | Panel de confianza (`#/panel`, `GET /api/panel`): KPIs de confiabilidad, trazabilidad, honestidad, revisión humana y privacidad, con botón «Verifícalo tú» (cadena + replay). Solo agregados; conteos < 5 se publican como «<5» | El jurado puede comprobar cada cifra; el panel avisa cuando hay pocas decisiones y qué no mide (satisfacción) | v2/README.md, HANDOFF.md |
| 2026-12-13 | Se crea HANDOFF.md, este registro y la regla «Documentación viva» | El equipo y los agentes retoman el proyecto sin perder contexto | HANDOFF.md, CLAUDE.md |
| 2026-12-13 | Pruebas re-ejecutadas (rama v2, c6431ca): integración 9/9; 50/50, 30/30, 19/20 | Cifras del pitch verificadas; sigue fallando D-10 | HANDOFF.md |
