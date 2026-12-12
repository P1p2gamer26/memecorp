# Inclusión y accesibilidad · ¿A qué puerta toco?

Responsable: **Gei**. Estado al 12 de diciembre de 2026.

El reto pide lenguaje claro y accesibilidad, y da puntos extra por voz y baja conectividad (criterio de Innovación, 20 %). Este documento reúne la investigación sobre cómo lograr que **cualquier persona** pueda usar la herramienta. Por ahora es solo investigación: todavía no hay código en el repo.

## 1. Para quién diseñamos

| Persona | Barrera | Qué proponemos |
|---|---|---|
| No sabe o no puede escribir | Escribir su problema | Botón **🎤 Hablar** (dictado en español de Colombia). Al usarlo, se activa sola la lectura en voz alta. |
| Lee con dificultad o tiene baja visión | Leer preguntas y respuestas | **🔊 Leerme todo en voz alta**: lee cada pregunta con sus opciones y la respuesta final. **A+ Letra más grande.** Alto contraste. |
| No conoce términos jurídicos | "Categorías" legales | Contar el problema con sus palabras; preguntas en lenguaje cotidiano y con botones. |
| Se abruma con mucho texto | Respuestas largas | **Respuesta corta primero**: una línea grande ("Ve a: Comisaría de familia") y el detalle debajo. |
| Usa lector de pantalla o teclado | Navegar la página | Foco en cada pregunta y en la respuesta corta, botones con estado (`aria-pressed`), anuncios con `aria-live`, foco visible. |
| Tiene mala señal o pocos datos | Conexión | Recomendación para el equipo: app instalable que funcione sin conexión. |
| Teme por su privacidad | Dar datos personales | Recomendación para el equipo: sin registro, sin guardar el relato y borrando datos personales en el celular (Ley 1581 de 2012). |
| Está en peligro o en crisis | Llegar tarde a la ayuda | Franja **"¿Estás en peligro ahora? Llama al 123"** siempre visible arriba. Si hay señales de crisis de salud mental: 123 y **línea 106** (Ministerio de Salud, gratuita, confidencial, 24/7). |
| Habla otro idioma | Español | Que el sistema acepte relatos en otros idiomas. Las lenguas indígenas quedan como visión: si el sistema no entiende con certeza, remite a una persona. |

## 2. Cómo se puede hacer (sin costo y sin servidor)

Todo lo propuesto usa funciones que ya traen los navegadores:

| Función | Cómo | Nota |
|---|---|---|
| Dictado por voz | `SpeechRecognition` del navegador, idioma `es-CO`. | Funciona en Chrome y Edge, no en todos los navegadores: si no está disponible, ocultar el botón. |
| Lectura en voz alta | `speechSynthesis` del navegador, `es-CO`, velocidad un poco más lenta (0,95). | Leer cada pregunta con sus opciones y la respuesta final, solo si la persona lo activa (o si usó el dictado). |
| Recordar preferencias | `localStorage`, siempre dentro de `try/catch`. | Si el navegador lo bloquea, la app debe seguir funcionando. |
| Letra grande | Una clase en `<body>` que sube el texto de 18 a 22 px. | Botones de mínimo 44-48 px de alto. |
| Respuesta corta primero | Una línea grande al inicio de la respuesta ("Ve a: Comisaría de familia", "Primero: llama al 123", "Habla con una persona"). | Darle el foco para que el lector de pantalla empiece por ahí. |
| Lector de pantalla y teclado | `aria-live` para anunciar resultados nuevos, `aria-pressed` en los botones que se activan, foco visible. | Probar con TalkBack (Android) y solo con teclado (Tab y Enter). |

## 3. Cómo validarlo

1. Probar en un celular Android con Chrome: dictado, lectura en voz alta y letra grande.
2. Probar con TalkBack: la primera frase que se lee debe ser la respuesta corta.
3. Recorrer todo solo con teclado.
4. Medir contraste con el inspector de accesibilidad de Chrome (WCAG 2.1 AA).
5. Probar con 3 a 5 personas reales en el evento y medir el tiempo hasta saber a dónde ir (meta del reto: menos de 2 minutos).

## 4. Pendientes y límites conocidos

- [ ] Decidir con el equipo qué funciones se implementan primero en la interfaz final.
- El dictado depende del navegador: funciona en Chrome y Edge, no en todos.
- **Lenguas indígenas:** no hay validación de que un modelo entienda Nasa Yuwe u otras lenguas. Presentarlo como visión, no como función lista.

## Fuentes

- Reto "¿A qué puerta toco?": https://hack.usecroma.com/retos/a-que-puerta-toco
- Línea 106 (Ministerio de Salud): https://minsalud.gov.co/salud/publica/salud-mental/Paginas/linea-106.aspx
- Referente de franja de seguridad y aviso de privacidad al inicio: Justice Connect (Australia), https://help.justiceconnect.org.au/
