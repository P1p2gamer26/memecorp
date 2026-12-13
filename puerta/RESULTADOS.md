# Resultados de experimentos de la puerta

Línea base de referencia: "remitir siempre" (enviar todo caso a remitir_persona). En set_casos acierta 38/50 = 76 %.

## 1. Qwen2.5-1.5B-Instruct local, opciones por letra, sin RAG

- Acierto: 11/50 = 22 % (meta 85 %).
- Fuente: `puerta/resultado_local.txt`.
- El modelo sobreclasifica hacia deuda_ejecutiva y violencia_intrafamiliar casos que debían remitirse.

## 2. Qwen2.5-1.5B con RAG sobre `tabla_rutas.md` y compuerta Jev al 70 %

- Acierto: 38/50 = 76 % (meta 85 %). Es igual a la línea base "remitir siempre" (38/50).
- Tiempo por caso: promedio 32,0 s, máximo 48,5 s.
- Por ruta esperada: remitir_persona 37/38, alimentos_ordinario 1/3, convivencia_inspector 0/3, convivencia_policia_en_sitio 0/3, hurto_celular 0/3.
- Lectura: el 76 % viene de remitir casi todo; el modelo no resuelve las rutas concretas.
- Fuente: `puerta/resultado_rag_jev.txt`.

## 3. Clasificador TF-IDF + regresión logística

- Entrenado con `puerta/entrenamiento/relatos_entrenamiento.csv` (70 relatos). Script: `puerta/entrenar.py`.
- Los casos del equipo están en la rama `origin/propuesta/front-hub-justicia` (`pruebas/casos_nuevos.csv`, `pruebas/casos_dificiles.csv`), no en el árbol de trabajo.

| Set | Sin compuerta | Con Jev | Base "remitir siempre" |
|---|---|---|---|
| set_casos | 24 % | 72 % | 76 % |
| casos_nuevos | 30 % | 77 % | 73 % |
| casos_dificiles | 20 % | 70 % | 70 % |

Solo supera la base en casos_nuevos (77 % contra 73 %); en los otros dos queda igual o por debajo.

## 4. Reglas del equipo (JavaScript, rama `propuesta/front-hub-justicia`)

- set_casos: 100 %. casos_nuevos: 100 %. casos_dificiles: 95 %.
- Advertencia: esos sets se usaron para escribir las reglas, así que estas cifras no son una medición limpia. Hace falta un set ciego para medir el rendimiento real.

## Conclusión

Con los datos disponibles, ningún modelo pequeño supera la línea base de remitir siempre. El motor de reglas del equipo es el producto. El modelo entrenado queda como comparación.

## Límites

- Pocos datos: 50 casos de evaluación y 70 relatos de entrenamiento.
- Datos sintéticos, sin validar por un consultorio jurídico.
- Modelos de 1,5 B parámetros corriendo en CPU.
- Sin datos de Croma para entrenar, porque sus términos de uso no están confirmados.
