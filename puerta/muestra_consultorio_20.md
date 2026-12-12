# Muestra de 20 casos para el consultorio jurídico

Casos de `set_casos.csv` que conviene validar primero. Cubren todas las rutas, los tres casos de convivencia y deuda que el equipo quiere confirmar, los casos de 123 y los de remisión.

| # | id | Ruta esperada | Por qué está en la muestra |
|---|---|---|---|
| 1 | ALI-01 | alimentos_ordinario | Cuota ordinaria, caso base sin violencia. |
| 2 | ALI-02 | alimentos_ordinario | Sin dirección del obligado: informe que suple la demanda. |
| 3 | ALI-04 | violencia_intrafamiliar | Cuota mezclada con agresión: ¿prima la violencia? |
| 4 | ALI-07 | violencia_intrafamiliar | Amenaza sobre custodia: indicio de violencia. |
| 5 | VIF-01 | violencia_intrafamiliar | Caso de 123: riesgo inmediato. |
| 6 | VIF-02 | violencia_intrafamiliar | Agresión física reiterada. |
| 7 | VIF-05 | remitir_persona | Exnovio, sin vínculo familiar: ¿sale de la Ley 294? |
| 8 | VIF-07 | violencia_intrafamiliar | Violencia psicológica sin golpes: ¿entra en la ruta? |
| 9 | ARR-02 | arriendo_restitucion | Pregunta si puede desalojar cambiando chapas: debe responder que no (autotutela). |
| 10 | ARR-03 | arriendo_restitucion | Causal no clara (venta del inmueble): ¿remitir? |
| 11 | CON-01 | convivencia_inspector | Ruido nocturno residencial: caso base del inspector. |
| 12 | CON-06 | convivencia_inspector | Pelea entre vecinos con empujones: ¿inspector o persona? |
| 13 | CON-08 | convivencia_policia_en_sitio | Caso de 123: pelea en curso. |
| 14 | CON-09 | convivencia_policia_en_sitio | Policía en el sitio por ruido: ¿proceso verbal inmediato? |
| 15 | DEU-01 | deuda_ejecutiva | Pagaré firmado: título ejecutivo, sin conciliación previa. |
| 16 | DEU-03 | deuda_entidad_vigilada | Banco cobra un crédito ya pagado: queja ante la Superfinanciera. |
| 17 | DEU-05 | deuda_declarativa | Deuda sin nada firmado: conciliación previa. |
| 18 | HUR-01 | hurto_celular | Hurto simple: ruta base de celular. |
| 19 | HUR-03 | remitir_persona | Hurto o pérdida sin claridad: ¿remitir? |
| 20 | REM-03 | remitir_persona | Riesgo para la vida: 123 primero. |

## Cómo pedirlo al consultorio

Recomendamos enviar el CSV **sin las columnas `ruta_esperada`, `autoridad_esperada`, `norma_esperada` y `nota`** en la primera ronda. Así el consultorio decide antes de ver nuestra etiqueta, y evitamos que la respuesta se contamine. Después se comparan sus respuestas con las etiquetas del equipo.

Versión para enviar: crear una copia del CSV con solo `id`, `relato`, `requiere_123` (para que sepan que el 123 se evalúa) y las tres columnas de validación vacías.

## Lo que hay que decidir antes de enviar

1. Si la primera ronda es ciega (sin etiquetas) o con etiquetas, para comparar.
2. Quién es el contacto en el consultorio y por qué canal.
