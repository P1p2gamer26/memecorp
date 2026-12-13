# Reglas del repo para agentes

- **Modelo:** el único modelo de Claude del proyecto es `claude-haiku-5-5`, en local, CI y Render. No pongas otro modelo en código, configuración ni documentación. Detalle en [MODELOS.md](MODELOS.md).
- **Secretos:** ninguna clave en el repo. Ver [SECRETOS.md](SECRETOS.md).
- **Base de datos:** Neon, proyecto `puertas-dev`, una sola rama (`pruebas`) para todo.
- **Despliegue de la V2:** Render, servicio `memecorp-v2`, desde la rama git `v2`. No hagas push a `main` sin preguntar.
