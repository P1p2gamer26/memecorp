# Guion del video (2:00) · «¿A qué puerta toco?» · MemeCorp

Unas 280 palabras: 2:00 a ritmo calmado. Lo que va entre corchetes se ve en pantalla y no se dice. Cada bloque corresponde a una diapositiva de la presentación en línea (`/presentacion/`), así que se puede grabar con la presentación o con el prototipo en pantalla.

Los dos casos de la demo se probaron con el motor de reglas que sirve el link del producto (rama `main`).

## Guion

**[0:00 · Diapositiva 1 · Portada, logo de MemeCorp]**
Somos MemeCorp, de Bogotá. Este es Mi Justicia, nuestra respuesta al reto «¿A qué puerta toco?» del Ministerio de Justicia.

**[0:08 · Diapositiva 2 · El problema]**
Una persona tiene un problema con un arriendo, una deuda o la cuota de su hijo, y no sabe a qué autoridad ir. Llega a la entidad equivocada, le inadmiten la demanda por no conciliar antes o se rinde. Casi la mitad de quienes tienen un problema jurídico no hace nada.

**[0:25 · Diapositiva 3 · Campo]**
Les preguntamos a abogados qué casos llegan más. Alimentos encabeza la lista. Con sus casos ambiguos y con los mentores del Track Justicia armamos las pruebas.

**[0:36 · Diapositiva 4 · Cómo funciona]**
La persona cuenta su problema con sus palabras. Un agente de IA extrae solo los hechos; no decide. Decide un motor de reglas escrito a partir de normas oficiales, y cada regla cita su ley. Los mismos hechos dan siempre la misma respuesta. Si no hay certeza, no inventamos: la remitimos a una persona.

**[0:58 · Diapositiva 5 · Caso 1, en el prototipo]**
[Escribir: «mi ex me golpea y no me da plata para mi hijo».]
Aquí salen dos puertas: la Comisaría de Familia, para la protección, con la Ley 2126 de 2021, y la cuota de alimentos, que se puede pedir en la misma comisaría. Con pasos y qué llevar.

**[1:15 · Diapositiva 6 · Caso 2, en el prototipo]**
[Escribir: «le presté plata a un amigo por Nequi y no me paga».]
Si faltan datos, pregunta: ¿firmó algún documento? Si no, va a un centro de conciliación, por la Ley 2220 de 2022. Si la persona no sabe, la remite a alguien que la oriente.

**[1:32 · Diapositiva 7 · Resultados]**
Lo medimos: 84 de 90 relatos bien orientados, 93 %, sin una sola norma inventada y en menos de cuatro segundos. Son casos de nuestro equipo; el siguiente paso es el set ciego del consultorio jurídico.

**[1:47 · Diapositiva 8 · Confianza]**
No guarda datos personales, no depende de los sistemas del Ministerio y, si hay riesgo para la vida, muestra las líneas 123 y 155.

**[1:54 · Diapositiva 9 · Cierre]**
Orientamos; no damos asesoría jurídica. ¿A qué puerta toco? Ahora lo sabes.

## Notas de producción

- **Grabación:** pantalla con la presentación en `/presentacion/` (flechas del teclado para avanzar) y, en las diapositivas 5 y 6, el prototipo en `/#/puerta`. Si el tiempo aprieta, la demo puede quedarse solo en la diapositiva con la captura del resultado.
- **Recortes si pasa de 2:00:** primero la diapositiva 3 (campo), después la 8 (confianza).
- **Cifras.** 93,3 % (84/90), 0 normas inventadas y p95 de 3,75 s salen del banco V2 con `claude-haiku-5-5` (HANDOFF, sección 7). Con solo reglas, los relatos coloquiales pasaron de 5/20 a 19/20. No decir «100 %»: esos resultados se midieron con los casos usados para escribir las reglas.
- **48,9 %** de las personas con un problema jurídico no hizo nada: DANE, Encuesta de Convivencia y Seguridad Ciudadana 2024 (resumido en el análisis de la base de conocimiento).
- **No decir** que las comisarías, inspecciones o centros de conciliación salen de datos de Croma: vienen de datos.gov.co y MinJusticia.
- El panel de confianza para el asesor está en la V2 (Render), no en el link de ngrok. Por eso este guion no lo muestra.
