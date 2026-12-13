# Reglas del repo para agentes

- **Modelo:** el único modelo de Claude del proyecto es `claude-haiku-5-5`, en local, CI y Render. No pongas otro modelo en código, configuración ni documentación. Detalle en [MODELOS.md](MODELOS.md).
- **Secretos:** ninguna clave en el repo. Ver [SECRETOS.md](SECRETOS.md).
- **Base de datos:** Neon, proyecto `puertas-dev`, una sola rama (`pruebas`) para todo.
- **Documentación viva (obligatoria):** todo cambio nuevo deja su documentación en el mismo trabajo, antes de darlo por terminado, para que cualquier resumen, pitch o explicación de cómo funciona la app salga de documentos al día. Un cambio sin documentar no está terminado. Haz esto siempre:
  1. Agrega una línea en [CHANGELOG_DOCS.md](CHANGELOG_DOCS.md) (fecha, qué cambió, qué significa para la persona o el jurado, documentos tocados).
  2. Actualiza el documento que describe esa parte: flujo, motor o diagrama → [docs/COMO_FUNCIONA.md](docs/COMO_FUNCIONA.md) y `docs/ARQUITECTURA.md`; V2 → `v2/README.md`; reglas o leyes → `motor-reglas/README.md` y `VERSIONES.md`; modelo → [MODELOS.md](MODELOS.md); secretos → [SECRETOS.md](SECRETOS.md); despliegue → [DESPLIEGUE.md](DESPLIEGUE.md); datos, riesgos, accesibilidad o normas → `docs/oficial/`.
  3. Si cambian las cifras de pruebas, un límite, una fuente o una decisión del equipo, actualiza [HANDOFF.md](HANDOFF.md) (secciones 5–7) y las tablas de resultados con la fecha y el commit de la medición.
  4. No documentes lo que no corriste ni verificaste: marca lo pendiente como pendiente. Nada de cifras o normas inventadas.
- **Despliegue de la V2:** Render, servicio `memecorp-v2`, desde la rama git `v2`. No hagas push a `main` sin preguntar.
