# Guion del video (≤ 2 min) · «¿A qué puerta toco?»

Solo texto para decir en voz (≈ 270 palabras, ~2:00 a ritmo calmado). Los corchetes son lo que se ve en pantalla, no se dice. Las cifras vienen de [HANDOFF.md](../HANDOFF.md), sección 7; si cambian, se actualizan allí y aquí.

## Guion

**[0:00 · Problema]**
En Colombia, mucha gente con un conflicto cotidiano no sabe a qué puerta tocar. Va a la equivocada, pierde semanas y se rinde.

**[0:12 · Lo que hicimos en campo]**
Escribimos a un pequeño foro de abogados para saber qué casos llegan más. Alimentos encabeza la lista. Y le pedimos los casos con respuestas ambiguas, los que más confunden a la gente, para probar y afinar la herramienta. Es un foro pequeño: orienta, no generaliza.
*(Pendiente: reemplazar por cifras reales cuando las tengamos, p. ej. «X de N abogados» y «K preguntas nuevas por sus casos».)*

**[0:30 · Solución]**
Aquí la persona cuenta su problema como quiera: escrito o con la voz, en cualquier idioma. Un agente extrae solo los hechos. Y el agente no decide nada. Decide un motor de reglas, hechas por nosotros a partir de fuentes oficiales: las APIs de Croma, la Secretaría del Senado y las fuentes que nos dieron los mentores del Track Justicia. Cada regla lleva la ley que la respalda y se versiona a mano. Por eso los mismos hechos siempre dan la misma respuesta. Y si no existe una regla oficial, no inventamos: la persona pasa con un humano.

**[0:58 · Caso 1]**
Ejemplo: «mi ex me golpea y no me da dinero para mi hijo». Responde con las dos puertas a tocar: la protección ante la violencia y la cuota de alimentos. Si hay una hoja de ruta oficial, la entrega paso a paso, con dónde consultar y dónde denunciar. Esa mejora nos la propusieron los mentores.

**[1:20 · Caso 2]**
Otro: un problema de arriendo. Si faltan datos, pregunta. Máximo cinco preguntas. Si aun así no hay una puerta clara, la remite a una persona.

**[1:35 · Confianza]**
Y el asesor tiene un panel donde ve qué tan confiables son las respuestas y puede verificarlas él mismo.

**[1:47 · Cierre]**
Orientamos, no damos asesoría jurídica. Son sugerencias que se pueden comprobar. ¿A qué puerta toco? Ahora lo sabes.

## Notas de producción
- Pantalla sugerida: caso 1 (relato → dos puertas → hoja de ruta con la cita de la ley), caso 2 (pregunta → remisión), panel `#/panel`.
- Si sobra tiempo, se puede agregar una de estas ideas; si falta, se recortan primero estas dos:
  - Contactos en vivo (teléfono y denuncia en línea consultados al responder, SIGEP y .gov.co).
  - Defensa de peligro: ante riesgo para la vida, línea 123/155 sin enviar el relato a la red.
- No decir «100 %»: el HANDOFF avisa que los 100 % no prueban generalización. Si se cita una cifra, la del banco con modelo (93,3 %, 84/90) y aclarar que se midió con casos del propio equipo.
- No decir que cubrimos comisarías o casas de justicia con datos de Croma: esas puertas salen «fuera de Croma» (datos.gov.co / MinJusticia).
