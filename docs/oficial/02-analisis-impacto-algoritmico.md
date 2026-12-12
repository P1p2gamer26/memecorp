# Análisis de impacto algorítmico

| | |
|---|---|
| Versión | 0.1, **borrador** del 12 de diciembre de 2026 |
| Elabora | Ingeniería de IA |
| Revisa | Calidad, Seguridad y Datos Personales |
| Aprueba | Gerencia y Producto, y la entidad. Quien elabora no aprueba. |
| Base | Directiva Conjunta 007 de 2025, arts. 13 y 14; Circular Externa 002 de 2024 de la SIC |

Debe cerrarse **antes** de que el sistema atienda a personas reales.

## ¿Se justifica usar IA?

La Circular 002 pide ponderar cuatro criterios.

| Criterio | Valoración |
|---|---|
| Idoneidad | La gente cuenta su problema con palabras propias. Las reglas solas acertaron 5 de 20 relatos coloquiales la primera vez; interpretar lenguaje es lo que un modelo aporta. **Falta demostrarlo midiendo el modelo.** |
| Necesidad | Un menú de opciones es menos invasivo y se conserva como salida cuando no se entiende el relato. No basta para quien no sabe cómo se llama su problema. |
| Razonabilidad | El modelo solo elige entre rutas escritas por personas. No redacta normas ni decide sobre derechos. |
| Proporcionalidad | No se pide identificación, no se guarda el relato y siempre hay una persona a quien acudir. |

**Conclusión provisional:** se justifica para interpretar el relato, no para detectar peligro ni para redactar la respuesta. Si el modelo no supera a las reglas con casos independientes, no debe usarse.

## A quién puede afectar

- Personas que viven violencia en la familia.
- Niñas y niños con derecho a alimentos, o víctimas de abuso.
- Personas con baja alfabetización, mayores, con discapacidad o sin buena conexión.
- Hablantes de regionalismos o de lenguas distintas al español.
- Litigantes y, a través de ellos, sus clientes.

## Riesgos

Probabilidad e impacto: 1 bajo, 2 medio, 3 alto. El valor es su producto. «Residual» es la estimación del equipo después de la medida.

| # | Riesgo | P × I | Medida | Estado | Residual | Responsable |
|---|---|---|---|---|---|---|
| 1 | No reconocer una situación de peligro | 2 × 3 = 6 | Reglas antes del modelo; toda respuesta de violencia muestra primero 123 y 155; líneas de emergencia en todas las páginas | Hecho. Cobertura limitada a las palabras previstas | **3** | IA |
| 2 | Enviar a la autoridad equivocada | 2 × 2 = 4 | Pregunta si hay duda; remite a una persona con certeza baja; objeción en cada respuesta | Parcial: falta medir el modelo | 2 | IA |
| 3 | Citar una norma inventada o derogada | 2 × 3 = 6 | El modelo no redacta; la tabla la escriben personas; revisión trimestral de vigencia | Hecho; falta la primera revisión por abogado | 2 | Producto |
| 4 | Que agresor y víctima compartan el celular | 2 × 3 = 6 | Salida rápida; no se guarda el relato | Parcial: el historial del navegador conserva la visita | **3** | Calidad |
| 5 | Peor servicio a quien habla con regionalismos | 3 × 2 = 6 | Casos coloquiales en las pruebas; menú de temas si no se entiende | Parcial: faltan lenguas indígenas, creole y lengua de señas | **4** | IA |
| 6 | Enviar datos personales al proveedor del modelo | 2 × 3 = 6 | Borrado de teléfonos, correos, documentos y direcciones; aviso para no escribir nombres | Hecho. No detecta nombres | **3** | Calidad |
| 7 | Tomar la orientación como asesoría jurídica | 2 × 2 = 4 | Aviso antes y después; consultorio jurídico en cada ruta | Hecho | 2 | Producto |
| 8 | Que un abogado pierda un término por confiar en el tablero | 2 × 3 = 6 | No se calculan términos; muestra la fecha de última revisión y las fuentes con retraso; enlaza la fuente oficial | Hecho en pantalla; falta probar con fuentes reales | **3** | Datos |
| 9 | Mostrar un proceso reservado o de otra persona | 1 × 3 = 3 | Se descartan antes de guardar; cada cuenta ve solo lo suyo | Diseño. El ingreso es simulado | 3 | Datos |
| 10 | Sobrecargar sistemas judiciales | 1 × 2 = 2 | Una consulta cada 3 segundos; el conector se detiene si lo bloquean | Diseño | 1 | Datos |
| 11 | Que confundan el prototipo con un sitio oficial | 2 × 2 = 4 | Aviso permanente; sin logo de GOV.CO; sin pedir cédula ni contraseña | Hecho | 1 | Producto |
| 12 | Instrucciones maliciosas dentro del relato | 2 × 2 = 4 | La salida se valida contra una lista cerrada; lo demás se descarta | Hecho en el front | 1 | Calidad |

Los riesgos con residual 3 o más exigen decisión escrita de la entidad antes de salir al público.

## Supervisión humana

- Con certeza baja, la respuesta remite a una persona. El umbral lo fija Calidad con datos, no Ingeniería de IA.
- Cada semana se revisan todas las objeciones y una muestra de respuestas sin relato.
- Cualquiera de los cuatro puede detener el sistema. Reactivarlo exige dos personas.

### Cuándo se detiene

1. Un caso de peligro no mostró el 123.
2. El acierto baja de 85 % en el conjunto independiente.
3. Se encuentra una norma derogada o inventada en pantalla.
4. Se filtra un dato personal.

Al detener el modelo, el front sigue con las reglas y el menú de temas.

## Equidad

Antes de publicar, medir por separado el acierto en: lenguaje coloquial de cada región, textos con errores de ortografía, hombres que denuncian violencia, parejas del mismo sexo, personas migrantes y personas mayores. Si un grupo queda 10 puntos por debajo del promedio, no se publica.

## Puntos para revisión de un abogado

1. **Caso VIF-05 (exnovio).** La etiqueta actual remite a una persona. El artículo 5 de la Ley 2126 de 2021 cubre a parejas y exparejas estables aunque no convivan, así que podría corresponder a la Comisaría de Familia.
2. **Violencia sexual contra menores.** El parágrafo 1, numeral 3, del mismo artículo la asigna a la Defensoría de Familia. Hoy la respuesta muestra 123, 141 y 122.
3. **Alimentos.** Confirmar cuándo corresponde la Comisaría y cuándo la Defensoría de Familia, según el municipio.
