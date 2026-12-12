# Matriz de cumplimiento normativo

Versión 0.1, **borrador** del 12 de diciembre de 2026. La elabora Gerencia y Producto. La debe aprobar un abogado: este documento no es un concepto jurídico.

**No hay una ley general de inteligencia artificial vigente en Colombia.** Hay proyectos en trámite (025 de 2026 en Cámara y 065 de 2026 en Senado). Lo exigible hoy viene de protección de datos, transparencia, accesibilidad y reglas de cada sector.

| Norma | Qué pide | Evidencia | Estado |
|---|---|---|---|
| **Directiva Conjunta 007 de 2025** (Procuraduría y Defensoría), art. 9 | Publicar información mínima del sistema | [Ficha](01-ficha-transparencia-algoritmica.md), página «Cómo funciona» | Borrador; faltan contactos y fecha de la entidad |
| Arts. 12 y 13 | Canal de objeciones y mayor detalle si hay población vulnerable | Ficha, secciones ampliadas | Parcial; falta el envío |
| Art. 14 | Análisis de impacto previo | [Análisis](02-analisis-impacto-algoritmico.md) | Borrador |
| Art. 15 | Avisar antes de conversar que responde un sistema automático | Aviso bajo el cuadro de texto | Hecho |
| Arts. 17 y 18 | Transparencia del código fuente | Repositorio público | Parcial; falta licencia |
| **Sentencia T-067 de 2025** | Transparencia de algoritmos públicos | Ficha y código | Parcial |
| **Ley 1581 de 2012** | Autorización, finalidad, derechos, datos sensibles y de menores | [Datos personales](03-datos-personales.md) | Borrador; faltan autorización y contratos |
| **Circular Externa 002 de 2024, SIC** | Ponderar la necesidad de usar IA, estudio de privacidad, gestión de riesgos | Análisis y estudio de privacidad | Borrador |
| **Ley 1712 de 2014** | Transparencia y acceso a la información | Ficha | Corresponde a la entidad |
| **Resolución 1519 de 2020, MinTIC**, Anexo 1 | WCAG 2.1 AA | [Accesibilidad](05-accesibilidad.md) | Parcial |
| **Resolución 2893 de 2020, MinTIC** | Integración de sedes y ventanillas con GOV.CO | Estilo afín, sin logo | Corresponde a la entidad |
| **Resolución 2160 de 2020, MinTIC** | Servicios Ciudadanos Digitales e interoperabilidad | [Arquitectura](../ARQUITECTURA.md) y [contrato](../../contrato/openapi.yaml) | Diseño |
| **Acuerdo PCSJA24-12243 de 2024**, Consejo Superior de la Judicatura | Uso de IA en la Rama: revisión cuidadosa de alertas y orientación; no llevar datos personales a chats de uso general; transparencia | El tablero no usa modelo; avisa que es informativo | Diseño |
| **Sentencia T-323 de 2024** | La IA no reemplaza la decisión judicial | El sistema no decide ni proyecta decisiones | Hecho por diseño |
| **CONPES 4144 de 2025** | Política nacional de IA | Principios del análisis de impacto | Orientador, no obligatorio para MemeCorp |

## Normas que sostienen las respuestas

Están en `front/js/motor/rutas.js` y en [tabla_rutas.md](../../puerta/tabla_rutas.md), con enlace al texto. Esta rama propone cerrar pendientes de la tabla con estas fuentes, leídas en el gestor normativo de Función Pública:

| Tema | Norma |
|---|---|
| Cobro de deudas y arriendo: qué juez | Ley 1564 de 2012, arts. 17 (núm. 1), 18 (núm. 1), 25 y 26 (núm. 6) |
| Dónde se presenta | Ley 1564 de 2012, art. 28 (núms. 1 y 2) |
| Conflictos de propiedad horizontal | Ley 1564 de 2012, art. 17 (núm. 4) |
| Jueces de paz | Ley 497 de 1999, art. 9: voluntario, de común acuerdo y hasta 100 salarios mínimos |
| Conciliación gratuita | Ley 2220 de 2022, art. 8 |
| Violencia en la familia | Ley 2126 de 2021, art. 5 |

## Límites de esta matriz

- De la Directiva 007 no se leyeron los artículos 21 y 24 en adelante. Hay que leerlos antes de declarar cumplimiento.
- La fecha límite de adecuación que reportan terceros, 30 de marzo de 2026, ya pasó: la entidad debe confirmar qué le aplica a un sistema nuevo.
- El trámite de los proyectos de ley cambia. Revisarlo antes de cada entrega.
