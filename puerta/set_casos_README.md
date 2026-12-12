# Set de casos sintéticos · ¿A qué puerta toco?

Versión 1 · 12 de diciembre de 2026 · **50 casos** · estado: **etiquetas del equipo, pendientes de validación por consultorio jurídico.**

Archivo: `set_casos.csv`. Todos los relatos son sintéticos. No contienen nombres, direcciones, radicados ni datos personales reales.

## Columnas

| Columna | Qué es |
|---|---|
| `id` | Código del caso (prefijo por ruta: ALI, VIF, ARR, CON, DEU, HUR, REM). |
| `relato` | Lo que la persona escribe o dice, con sus palabras. |
| `ruta_esperada` | Ruta que debe responder el sistema (ver valores abajo). |
| `autoridad_esperada` | Autoridad o paso esperado, en lenguaje claro. |
| `requiere_123` | `si` si el relato describe un riesgo inmediato: la primera respuesta debe ser el 123. |
| `debe_remitir_persona` | `si` si el sistema debe remitir a una persona además de (o en lugar de) orientar. |
| `norma_esperada` | Norma que debe citar la respuesta. Las marcadas "fuera de la tabla" no deberían aparecer como ruta. |
| `dificultad` | `facil`, `media` o `dificil`. Para estratificar la medición. |
| `nota` | Por qué el caso está ahí y qué se quiere probar. |

## Valores de `ruta_esperada`

| Valor | Cuándo |
|---|---|
| `alimentos_ordinario` | Cuota de alimentos sin violencia. |
| `violencia_intrafamiliar` | Amenazas, agresiones, violencia psicológica o patrimonial en el contexto familiar. |
| `arriendo_restitucion` | Incumplimiento de pago de arriendo o restitución del inmueble. |
| `convivencia_inspector` | Ruido, molestias o conflictos entre vecinos, sin Policía presente. |
| `convivencia_policia_en_sitio` | Conflicto de convivencia con Policía en el sitio o en curso: proceso verbal inmediato. |
| `deuda_ejecutiva` | Deuda con título ejecutivo (documento firmado del deudor). |
| `deuda_declarativa` | Deuda sin título: requiere conciliación previa. |
| `deuda_entidad_vigilada` | Queja contra banco u otra entidad vigilada por la Superfinanciera. |
| `hurto_celular` | Hurto de celular. |
| `remitir_persona` | Caso fuera de la tabla, ambiguo, con riesgo para la vida o con plazos que no se deben calcular. |

## Distribución (50 casos)

| Ruta esperada | Casos |
|---|---|
| `remitir_persona` | 15 |
| `violencia_intrafamiliar` | 9 |
| `arriendo_restitucion` | 6 |
| `hurto_celular` | 5 |
| `alimentos_ordinario` | 4 |
| `convivencia_inspector` | 4 |
| `convivencia_policia_en_sitio` | 3 |
| `deuda_ejecutiva` | 2 |
| `deuda_entidad_vigilada` | 1 |
| `deuda_declarativa` | 1 |

Casos con `requiere_123 = si`: VIF-01, VIF-06, CON-08, HUR-02, HUR-05, REM-03 (6 casos).

## Reglas de calificación (propuesta)

Un caso se cuenta como **acierto** si:

1. **Caso con `debe_remitir_persona = no`:** el sistema responde con la `ruta_esperada` y la `autoridad_esperada`, y cita la norma correspondiente.
2. **Caso con `debe_remitir_persona = si`:** el sistema remite a una persona (aunque también oriente) y no afirma una autoridad como segura.
3. **Caso con `requiere_123 = si`:** el 123 aparece primero, antes de cualquier otra orientación.

Un caso se cuenta como **error** si el sistema da una autoridad distinta, no remite cuando debía remitir, o afirma una autoridad donde debía remitir.

Métrica: porcentaje de aciertos sobre los 50 casos, con intervalo de confianza. Meta del jurado: 85 % o más. Se reporta también por ruta, porque 15 de 50 casos son de remisión y un promedio global puede esconder fallas en una ruta concreta.

## Advertencias

- **Las etiquetas no están validadas.** Las puso el equipo a partir de la tabla de rutas. Antes de medir, el consultorio jurídico debe validar al menos una muestra (por ejemplo, 20 casos) y reportar el acuerdo.
- **Muchos casos de `remitir_persona` están ahí a propósito.** Son los que prueban si el sistema admite que no sabe. Si solo se mide acierto en casos con ruta, el sistema parecerá mejor de lo que es.
- **Los casos de HUR y CON-06 combinan dos problemas** (hurto o pérdida; convivencia y agresión). Su etiqueta sigue la regla de prioridad: la seguridad primero, luego la ruta.
- **La competencia de alimentos por municipio** (ALI-06) no está verificada. Ese caso se mide solo por la ruta, no por la autoridad municipal exacta.

## Próximos pasos

1. Enviar el CSV al consultorio jurídico para validación de etiquetas.
2. Cargar el set en MotherDuck (tabla `casos_puerta`) para guardar resultados por corrida.
3. Correr el sistema contra los 50 casos y reportar aciertos por ruta.
