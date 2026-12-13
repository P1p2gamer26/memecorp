# Capa entrenada de ruta · 2026-12-13 00:53

Entrenamiento: 220 relatos sintéticos (0 quitados por fuga). Compuerta: si la probabilidad no llega a 70 %, se remite a una persona. Celdas: sin compuerta (con compuerta). Promedio: sin compuerta.

| Modelo | Modo | set_casos.csv | casos_nuevos.csv | casos_dificiles.csv | Promedio | Entrenar (s) |
|---|---|---|---|---|---|---|
| e5-base | congelado | 76% (50%) | 73% (47%) | 75% (30%) | **75%** | 7 |
| e5-large-instruct | congelado | 68% (42%) | 77% (43%) | 70% (25%) | **72%** | 191 |
| bge-m3 | congelado | 72% (60%) | 77% (63%) | 80% (35%) | **76%** | 144 |

Base «remitir siempre»: set_casos.csv 30%, casos_nuevos.csv 33%, casos_dificiles.csv 25%.
Mejor: **bge-m3 · congelado**, guardado en `modelos/capa_ruta/`.
