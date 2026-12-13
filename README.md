# Mi Justicia

Prototipo de MemeCorp para el GovTech Hackathon 2026. **No es un sitio oficial del Estado.** Los procesos judiciales que muestra son inventados.

- **¿A qué puerta toco?** Cuentas tu problema y te dice a qué autoridad ir, por qué y qué llevar.
- **Mis procesos al día.** Reúne en una vista las novedades, accesos, solicitudes y audiencias de un abogado. Los dos perfiles de prueba son ficticios: Andrés Felipe Cardona Ruiz y Natalia Ospina Mejía.
- **Tu gestión.** En «Para hoy», cada abogado o funcionario registra lo que hizo en cada proceso, ve sus cifras de la semana o del mes y descarga el informe mensual en Excel.
- **Cuentas y consultas** (`#/cuentas`). Simula la vinculación de las plataformas que piden cuenta, sin campo de contraseña, y permite personalizar los pasos que sigue el agente en las plataformas públicas.

**Cómo funciona por dentro, diagrama y resultados: [docs/COMO_FUNCIONA.md](docs/COMO_FUNCIONA.md).** En línea: https://starr-priceable-lisha.ngrok-free.dev

**Regla: el único modelo de Claude del proyecto es `claude-haiku-5-5` (Claude Haiku 5.5),** en local, CI y Render. No se cambia sin acuerdo del equipo; detalle en [MODELOS.md](MODELOS.md).


## Verlo

Necesitas Node 18 o superior. No hay nada que instalar.

```
node front/servidor.mjs
```

Abre http://localhost:4173. Para ver el tablero, entra con «Abogado de prueba 1».

## Conectar el agente

1. Implementa `POST /v1/orientar` según [contrato/openapi.yaml](contrato/openapi.yaml), con las [instrucciones del modelo](prompts/orientador.system.md).
2. Pon la dirección en [front/config.js](front/config.js).
3. Mide: `node pruebas/evaluar.mjs --api http://localhost:8000 --min 0.85`.

Si el agente falla, el front sigue con sus reglas locales.

## Pruebas

```
node pruebas/evaluar.mjs
node pruebas/integracion.mjs
```

| Conjunto | Reglas, sin modelo |
|---|---|
| 50 casos del equipo | 50 |
| 30 casos nuevos | 30 |
| 20 relatos coloquiales, primera medición | **5** |
| Los mismos 20, después de corregir | 19 |

Los dos primeros resultados no prueban que generalice: las reglas se escribieron conociendo esos casos. El tercero muestra por qué hace falta el modelo.

## Dónde está cada cosa

| Carpeta | Contenido |
|---|---|
| `front/` | Sitio estático. `js/servicio.js` es la única conexión con el back |
| `contrato/` | API entre el front y el agente |
| `puerta/` | Tabla de rutas y casos del equipo |
| `pruebas/` | Evaluación e integración |
| `prompts/` | [Mega prompt](prompts/MEGA_PROMPT.md), instrucciones del agente y bitácora |
| `docs/` | [Arquitectura y X-Road](docs/ARQUITECTURA.md) |
| `docs/oficial/` | Borradores: [transparencia](docs/oficial/01-ficha-transparencia-algoritmica.md), [impacto](docs/oficial/02-analisis-impacto-algoritmico.md), [datos personales](docs/oficial/03-datos-personales.md), [roles y equipos](docs/oficial/04-roles-y-equipos.md), [accesibilidad](docs/oficial/05-accesibilidad.md), [normas](docs/oficial/06-matriz-normativa.md) |
