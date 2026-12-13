# Guion del video (≤ 2 min) · «¿A qué puerta toco?»

Solo texto para decir en voz (≈ 290 palabras; con ritmo normal se pasa un poco de 2:00: ensayar con cronómetro y recortar el caso 2 si hace falta). Los corchetes son lo que se ve en pantalla, no se dice. Las cifras vienen de [HANDOFF.md](../HANDOFF.md), sección 7; si cambian, se actualizan allí y aquí.

## Guion

**[0:00 · Problema]**
En Colombia, mucha gente con un conflicto cotidiano no sabe a qué puerta tocar. Va a la equivocada, pierde semanas y se rinde.

**[0:12 · Lo que hicimos en campo]**
Escribimos a un foro de abogados para saber qué casos llegan más. Alimentos encabeza la lista, y sus casos ambiguos son los que hoy usamos para probar la herramienta. Además, validamos muchos de esos casos con los mentores del Track Justicia.
*(Sin cifras por ahora. Cuando las tengamos: «X de N abogados» y cuántas preguntas o reglas nacieron de sus casos.)*

**[0:30 · Solución]**
Aquí la persona cuenta su problema como quiera: escrito o con la voz. Un agente extrae solo los hechos. Y el agente no decide nada. Decide un motor de reglas, hechas por nosotros a partir de fuentes oficiales: las APIs de Croma, la Secretaría del Senado y las fuentes que nos dieron los mentores del Track Justicia. Cada regla lleva la ley que la respalda, y la versionamos a mano a propósito: en justicia una regla equivocada manda a alguien a la puerta equivocada, así que ningún cambio entra solo. Por eso los mismos hechos siempre dan la misma respuesta. Y si no existe una regla oficial, no inventamos: la persona pasa con un humano.

**[0:58 · Caso 1]**
Ejemplo: «mi ex me golpea y no me da dinero para mi hijo». Responde con las dos puertas a tocar: la protección ante la violencia y la cuota de alimentos. Si hay una hoja de ruta oficial, la entrega paso a paso, con dónde consultar y dónde denunciar. Esa mejora nos la propusieron los mentores.

**[1:20 · Caso 2]**
Otro: un problema de arriendo. Si faltan datos, pregunta. Máximo cinco preguntas. Si aun así no hay una puerta clara, la remite a una persona.

**[1:35 · Confianza y trazabilidad]**
Y todo es trazable. Cada paso de la respuesta cita la ley, y esa cita se comprueba contra el texto oficial: si una sola frase no aparece, el motor no arranca. El asesor, en su panel, ve qué tan confiables son las respuestas y puede repetir cualquier decisión para verificarla él mismo.

**[1:47 · Cierre]**
Orientamos, no damos asesoría jurídica. Son sugerencias que se pueden comprobar. ¿A qué puerta toco? Ahora lo sabes.

## Pregunta difícil: «¿Por qué no dejar que la IA haga todo, incluso las reglas?»

**Respuesta corta (10 s):**
Porque la IA entiende muy bien el relato, pero en justicia no puede inventar la regla. Las reglas salen de fuentes oficiales y cambian solo con revisión humana.

**Respuesta completa (30 s):**
Separamos dos trabajos. Entender lo que la persona cuenta es lenguaje, y ahí la IA es excelente. Decidir a qué puerta ir es una regla, y ahí necesitamos tres cosas que una IA no garantiza: que los mismos hechos den siempre la misma respuesta, que cada paso cite la ley y que se pueda auditar. Una IA que escribe sus propias reglas puede equivocarse con total seguridad, y quien paga el error es la persona que toca la puerta equivocada. Por eso las reglas y la ley que las respalda están versionadas: el motor ni arranca si algo cambió sin subir de versión. Y cada cita se comprueba contra el texto oficial. En nuestras pruebas, el modelo no inventó ninguna norma (0). No es no usar IA: es usarla donde aporta y no donde arriesga a la persona.

**Por qué a mano (lo que hay detrás):**
- **Responsabilidad:** una regla nueva es una decisión jurídica; alguien tiene que poder responder por ella.
- **Determinismo:** si las reglas cambiaran solas, la misma consulta daría respuestas distintas según el día. Por eso el motor tampoco consulta Croma al vuelo: las normas se verifican antes, una vez, y quedan congeladas.
- **Fuentes oficiales:** una regla nueva nace cuando llega una fuente oficial nueva, no de lo que «sabe» el modelo.

**Si insisten («¿no sería más rápido y escalable?»):**
Sí, sería más rápido, y es un costo que aceptamos: nuestro riesgo no es ir lento, es mandar a alguien a la autoridad equivocada. Lo que sí es escalable es el método: cada fuente oficial nueva produce reglas nuevas con el mismo proceso. Y la IA acelera lo demás: entender el relato, voz y preguntas.

**Límite honesto (si lo preguntan):**
Algunas etiquetas de prueba que cambiamos siguen pendientes de visto bueno jurídico. Por eso decimos «sugerencias» y no «asesoría», y por eso la revisión humana es parte del diseño.

## Notas de producción
- Pantalla sugerida: caso 1 (relato → dos puertas → hoja de ruta con la cita de la ley), caso 2 (pregunta → remisión), panel `#/panel`.
- Si sobra tiempo, se puede agregar una de estas ideas; si falta, se recortan primero estas dos:
  - Contactos en vivo (teléfono y denuncia en línea consultados al responder, SIGEP y .gov.co).
  - Defensa de peligro: ante riesgo para la vida, línea 123/155 sin enviar el relato a la red.
- No decir «100 %»: el HANDOFF avisa que los 100 % no prueban generalización. Si se cita una cifra, la del banco con modelo (93,3 %, 84/90) y aclarar que se midió con casos del propio equipo.
- No decir que cubrimos comisarías o casas de justicia con datos de Croma: esas puertas salen «fuera de Croma» (datos.gov.co / MinJusticia).
