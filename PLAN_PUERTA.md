# Plan · ¿A qué puerta toco?

Reto elegido: **A2, "¿A qué puerta toco?"** (MinJusticia), track Justicia. El plan B es **A1, "Mis procesos al día"**.

## Qué hace el sistema

Una persona cuenta su problema con sus palabras (arriendo, deuda, cuota de alimentos, vecinos, violencia familiar). El sistema responde:

1. A qué autoridad ir (una de las seis "puertas").
2. Qué norma la respalda.
3. Qué llevar.
4. Si no hay certeza, remite a una persona.

No calcula términos, no guarda datos personales, no da consejo jurídico.

## Arquitectura en tres piezas

```
Persona → [Agente 1: Orientador] → [Filtro Jev (TypeSafe)] → Respuesta
                    ↑                          │
                    └── [Agente 2: Datos]      └─ confianza baja o riesgo → persona
```

- **Agente 1, Orientador (LLM):** convierte el texto libre en una ruta estructurada: categoría, autoridad, norma y qué llevar. Solo elige entre las rutas de la tabla validada; no inventa autoridades.
- **Filtro Jev (TypeSafe):** decide sí o no con un porcentaje de confianza. Es la compuerta: si la confianza es baja o el caso no encaja en las rutas, no responde y remite a una persona. Umbral inicial 70 %, ajustable.
- **Agente 2, Datos abiertos:** consulta fuentes públicas de Bogotá y Colombia (datos.gov.co, Croma) para dar contexto útil: dónde queda la comisaría o la inspección por localidad, y qué documentos piden. Cada dato lleva su fuente.

## Decisión pendiente: modelo del Agente 1

- **Claude API** (opción recomendada para hoy): los créditos de Claude Community ya están disponibles y es lo que usan las plantillas de los sponsors.
- **Hugging Face** (modelo abierto): cumple mejor si el jurado valora "IA abierta", pero requiere token, probar latencia y elegir un modelo en español. Lo dejaría como reemplazo si sobra tiempo.

Recomendación: arrancar con Claude API y dejar el modelo detrás de una interfaz para cambiarlo por uno de Hugging Face sin reescribir el sistema.

## Riesgos y cómo se mitigan

| Riesgo | Mitigación |
|---|---|
| Respuesta incorrecta en un caso real | Filtro Jev + remisión a persona cuando la confianza es baja. |
| Caso de violencia o peligro | Regla fija: la primera respuesta es la línea de emergencia (123). No pasa por el LLM. |
| Datos personales | No se guardan. Los casos de prueba son sintéticos. |
| Créditos agotados | Datos guardados en MotherDuck; llamadas en vivo solo en el demo. |
| Enlaces rotos a normas | Firecrawl los revisa antes de la demo. |

## Set de prueba

- 50 a 100 casos sintéticos, con la autoridad correcta etiquetada.
- Meta del jurado: 85 % o más de acierto, y menos de 2 minutos para llegar a la respuesta.
- Guardar resultados en MotherDuck y mostrar el porcentaje en el video.

## Reparto propuesto (4 personas)

| Rol | Tarea |
|---|---|
| Producto y contenido | Tabla de rutas, textos en lenguaje claro, guion del video. |
| Dev 1 | Agente 1 (Orientador) con salida estructurada; set de 50 casos. |
| Dev 2 | Filtro Jev y umbral de confianza; interfaz del chat. |
| Dev 3 | Agente 2 (datos abiertos), despliegue y link público. |

## Orden de trabajo

1. Cerrar la tabla de rutas (quedan sin verificar: deuda, convivencia, plazos de arriendo).
2. Armar el set de 50 casos.
3. Agente 1 con salida estructurada, probado contra el set.
4. Filtro Jev con umbral; medir.
5. Interfaz, accesibilidad y voz (si alcanza).
6. Agente 2 de datos abiertos.
7. Despliegue, prueba desde celular, video.

## Corte de tiempo

- Control 1 (5:00 p. m. sábado): una consulta real pasa por todo el sistema.
- Control 2 (9:00 p. m. sábado): el link abre desde un celular fuera de la red del evento.
- Control 3 (1:00 a. m. domingo): se congelan funciones.
- Control 4 (12:00 m. domingo): todo enviado.
