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

## Decisión: modelo del Agente 1 con Hugging Face

Decidido por el equipo: **Hugging Face** en lugar de Claude, para no gastar tokens y porque el jurado puede valorar un modelo abierto.

**Alerta antes de comprometerse:** el plan gratuito de Hugging Face Inference tiene un crédito muy pequeño (menos de $0,10 al mes según su documentación oficial). Al agotarse, cada llamada se cobra o se bloquea. Para una demo con cientos de consultas eso no alcanza.

Por eso, antes de construir sobre Hugging Face hay que hacer una prueba de costo y latencia:

1. Probar un modelo abierto en español con 20 casos y medir costo y tiempo por respuesta.
2. Si no alcanza el crédito gratuito, elegir una de estas salidas:
   - Cuenta PRO de Hugging Face (pago fijo mensual; hay que aprobarlo como gasto del equipo).
   - Modelo pequeño que corra en un Space gratuito o en CPU propia.
   - Respaldo con Claude API, usando los créditos de Claude Community, solo para el demo.
3. Dejar el modelo detrás de una interfaz para cambiarlo sin reescribir el sistema.

## Fase actual: investigación (sin producto)

Por ahora no se construye producto. Se trabaja en:

- Confirmar costo y límites de Hugging Face con la prueba de la sección anterior.
- Elegir dos o tres modelos abiertos en español para comparar.
- Cerrar la tabla de rutas (deuda, convivencia y plazos de arriendo sin verificar).
- Armar el set de 50 casos sintéticos con la autoridad correcta.
- Confirmar si el jurado valora un modelo abierto (preguntar en el grupo general o a la organización).

## Riesgos y cómo se mitigan

| Riesgo | Mitigación |
|---|---|
| Respuesta incorrecta en un caso real | Filtro Jev + remisión a persona cuando la confianza es baja. |
| Caso de violencia o peligro | Regla fija: la primera respuesta es la línea de emergencia (123). No pasa por el LLM. |
| Datos personales | No se guardan. Los casos de prueba son sintéticos. |
| Créditos agotados | Datos guardados en MotherDuck; llamadas en vivo solo en el demo. |
| Enlaces rotos a normas | Firecrawl los revisa antes de la demo. |

## Enfoque de datos: RAG, no entrenamiento

Lo que se quiere es que el modelo responda con la información correcta y citada, no que la "aprenda". Para eso se usa **RAG** (recuperación + respuesta): el modelo consulta un índice de normas y rutas, y responde con esos fragmentos y su fuente.

Por qué no entrenar:
- Entrenar o ajustar un modelo (fine-tuning) necesita GPU, y en el plan gratuito de Hugging Face no es viable en 24 horas.
- Si cambia una norma, con RAG se actualiza el índice; con entrenamiento habría que volver a entrenar.
- El jurado pide que cada respuesta cite la norma. Con RAG la cita sale del índice, no de la memoria del modelo.

Qué se necesita para RAG gratis:
- Modelo abierto en español que corra en Hugging Face (Space gratuito o inferencia) o en local.
- Índice pequeño: texto de las normas de referencia y las rutas validadas, en un archivo o en una base simple.
- Un buscador simple sobre ese índice (sin servicios de pago).

**Sobre los datos de Croma:** el conector de Croma está pensado para que Claude consulte datos en vivo, no para entrenar modelos. Antes de guardar o usar datos de Croma en un índice o en un modelo hay que revisar sus términos de uso. Hasta confirmarlo, Croma se usa solo para consultas en vivo en el demo.

## Agente 2: búsqueda y scraping de datos abiertos

Función: buscar en fuentes públicas de Bogotá y Colombia información útil para orientar (dónde queda la comisaría o inspección por localidad, qué documentos piden, qué normas aplican).

Reglas para el scraping:
- Solo páginas públicas de entidades del Estado. Revisar `robots.txt` y los términos de cada sitio antes de scrapear.
- Nada de datos personales: si una página lo muestra, no se guarda.
- Guardar la URL y la fecha de consulta junto a cada dato.
- Preferir APIs abiertas (datos.gov.co) sobre scraping cuando existan.
- Scraping con límite de velocidad para no sobrecargar los sitios.

Fuentes candidatas para revisar: datos.gov.co (API), sitios de alcaldías y secretarías de Bogotá, normograma de Función Pública, Rama Judicial (directorio de despachos y sedes).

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
