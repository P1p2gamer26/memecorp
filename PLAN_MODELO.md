# Plan · De un motor de reglas a un orientador que entiende

Domingo 13 de diciembre de 2026, 00:30. Sigue a [PLAN_PUERTA.md](PLAN_PUERTA.md) y a [puerta/RESULTADOS.md](puerta/RESULTADOS.md).

## Decisiones del 13 de diciembre, 00:45

- **Todo corre en este PC** (GTX 1650 de 4 GB, 7,5 GB de RAM): back, modelo y despliegue. Ningún relato sale a un proveedor externo.
- **Modelo para entender y redactar:** Qwen3-4B-Instruct-2507, cuantizado a 4 bits (Q4_K_M, 2,4 GB), con llama.cpp en la GPU. Es el más capaz que cabe entero en 4 GB de VRAM. Gemma 3 4B queda como segunda opción para el banco.
- **Sin llave de Jev:** `chat-croma-jev` también necesita su propia llave de TypeSafe. Se reemplaza por un **filtro de confianza local al estilo Jev**: el modelo local responde preguntas de sí o no y la confianza sale de la probabilidad de la respuesta (logprobs). Mismo patrón, sin costo.
- **Capa entrenada con Hugging Face:** clasificador `multilingual-e5` ajustado (transformers / SetFit) con el conjunto de desarrollo. Entrena en minutos en este PC y da la segunda opinión del paso 4. La destilación con QLoRA de un modelo generativo queda para el horizonte B.

## Visión acordada (13 de diciembre, 01:00)

Un **chat** que entiende cualquier situación cotidiana («me quiero divorciar», «me robaron», «no sé qué hacer con…»), pregunta lo justo (máximo 2 preguntas, incluida la edad cuando cambia la ruta), dice **a qué autoridad ir** (lo que mide el jurado), explica paso a paso, dice qué llevar y muestra **la sede más cercana en un mapa**.

| Pieza | Archivo | Estado |
|---|---|---|
| Catálogo de trámites con fuente oficial (≈33 trámites) | `puerta/tramites/*.json`, ids en `IDS.md` | En curso (agente) |
| Casos reales anonimizados (Firecrawl), ciego y desarrollo | `puerta/casos_reales/` | En curso (agente) |
| Sedes con coordenadas (4.571: Fiscalía, salas de denuncia, ICBF, comisarías, conciliación, consultorios, Casas de Justicia; notarías e inspecciones solo Bogotá) | `puerta/datos/sedes.json`, `fuentes_sedes.json` | Hecho |
| Chat: riesgo → recuperación e5 (5 candidatos) → Qwen elige → preguntas → Qwen redacta → verificador → sedes | `puerta/chat.py` (`POST /v1/chat`, `GET /v1/sedes`) | Hecho, con tests |
| Vista: respuesta personal + ficha plegada + mapa OpenStreetMap + «Usar mi ubicación» | `front/js/vistas/respuesta_chat.js` | Hecho |
| Capa entrenada (Hugging Face): mejor bge-m3 congelado, 76 % de acierto de ruta (base real 25–33 %) | `puerta/capa_entrenada.py`, `RESULTADOS_CAPA.md` | Hecho; falta usarla en el chat |
| Medición del chat | `puerta/evaluar_chat.py` | Hecho |

**Corrección de la medición:** `esperado()` convertía en `remitir_persona` todo caso con `debe_remitir_persona=si` (por ejemplo, violencia que va a la Comisaría y además se confirma con una persona). Por eso «remitir siempre» parecía dar 76 %. La base real es 25–33 %. Las cifras anteriores de `RESULTADOS.md` comparaban contra una base inflada.

**Recursos disponibles:** Croma (muchos créditos: normas, SUIT, tutelas como casos reales), Firecrawl (por el conector; la llave de `~/.profile` está vencida para scripts), ClickHouse (el conector es solo de lectura; para guardar resultados de evaluación hace falta una llave de escritura), y los repos de croma-labs (`croma-clickhouse` como plantilla para guardar evaluaciones, `ventanilla` como referencia de respuestas con fuente oficial).

Hay dos horizontes:

- **A. Hackathon (hoy, hasta grabar el pitch a las 10:30 a. m.)**: un corte que ya funcione con un modelo de verdad y una respuesta personal.
- **B. Después (4 a 6 semanas)**: medir bien, mejorar el modelo y validarlo con personas.

## 1. Por qué cambiar

| Hecho | Dónde se ve |
|---|---|
| Las reglas dan 100 % en los casos con que se escribieron y solo **5 de 20** con relatos coloquiales nuevos. Después de corregirlas subieron a 19, pero otra vez conociendo los casos. | [README.md](README.md), tabla de pruebas |
| No hay un conjunto ciego. Ninguna cifra actual mide cómo le irá a una persona real. | [puerta/RESULTADOS.md](puerta/RESULTADOS.md), sección 4 |
| Los modelos que se probaron eran de 1,5 B y corrían en CPU. Qwen3-30B quedó configurado en `motor.py`, pero nunca se midió. Todavía no se sabe qué hace un modelo capaz. | `puerta/motor.py`, `RESULTADOS.md` |
| La respuesta es la misma ficha para todos: no usa nada de lo que contó la persona, salvo las «señales». | `front/js/vistas/puerta.js`, `cuerpo()` |
| `POST /v1/orientar` no existe. El front siempre cae a las reglas locales (`api: ''`). | `front/config.js`, [PLAN_WHATSAPP.md](PLAN_WHATSAPP.md) |

## 2. La idea central

**El modelo entiende y redacta. La tabla y las normas mandan sobre lo jurídico.**

```
relato
  │
  ├─ 1. Riesgo: reglas fijas, siempre primero (hay_riesgo). Si hay peligro: 123 y se corta.
  ├─ 2. Anonimizar: quitar nombres, cédulas, teléfonos y direcciones antes de salir del equipo.
  ├─ 3. Entender: el modelo extrae HECHOS en JSON, cada uno con su certeza.
  ├─ 4. Decidir: reglas legibles sobre los hechos + voto del modelo + filtro Jev.
  │        ├─ falta un dato que cambia la ruta → 5. Preguntar (máximo 2 preguntas)
  │        └─ no hay acuerdo o la certeza es baja → remitir a una persona
  ├─ 6. Redactar: el modelo escribe la respuesta para ESTA persona, usando solo
  │        la ficha de la ruta, los artículos recuperados (RAG) y sus hechos.
  ├─ 7. Verificar: autoridad, normas y líneas deben estar en la ficha. Si no, se usa la plantilla.
  └─ front: respuesta personal, con la ficha completa plegada debajo.
```

Por qué así y no «el modelo decide todo»:

- Las reglas actuales fallan porque leen **palabras**. Las reglas sobre **hechos** («hay un documento firmado», «la otra persona es la expareja») no dependen de cómo habla la persona. Entender el lenguaje es trabajo del modelo.
- La decisión sigue siendo auditable, que es lo que pide el jurado en viabilidad y en la ficha de transparencia.
- Es el mismo patrón de `chat-croma-jev`: el modelo responde preguntas sencillas con un porcentaje y unas reglas a la vista deciden. Se puede contar así en el pitch.

### Hechos que extrae el modelo (paso 3)

| Hecho | Valores | Para qué sirve |
|---|---|---|
| `tema` | familia, pareja, vecinos, arriendo, deuda, banco, robo, otro | Primer filtro de la ruta |
| `otra_parte` | pareja, expareja, familiar, vecino, arrendador, arrendatario, entidad, desconocido | Violencia intrafamiliar o convivencia |
| `hay_violencia` | sí, no, no sé | Gana sobre todo lo demás |
| `pasa_ahora` | sí, no | Policía en sitio o inspector |
| `menor_afectado` | sí, no | Remitir y líneas 141 / 122 |
| `documento_firmado` | sí, no, no sé | Deuda ejecutiva o declarativa |
| `hijos_en_comun` | sí, no, no sé | Alimentos; también filtra «qué llevar» |
| `que_quiere` | frase corta | Personaliza el siguiente paso |
| `ya_hizo` | frase corta | No repetir pasos ya dados |
| `municipio` | texto o vacío | Sede más cercana |
| `varios_problemas` | sí, no | Remitir o mostrar alternativa |

Cada hecho lleva `certeza` (alta, media, baja). Un hecho con certeza baja que cambia la ruta se convierte en pregunta.

## 3. Medir primero (A y B)

Sin un conjunto ciego no se puede decir que algo mejora. Es lo primero que se hace.

**Conjunto de desarrollo** (se puede mirar y usar para ajustar): los 50 de `set_casos.csv`, los 50 de `pruebas/`, los 150 sintéticos y los 70 de entrenamiento.

**Conjunto ciego** (nadie que ajuste prompts o reglas lo lee):

- 200 relatos nuevos generados por **otros** modelos, no por el que se va a evaluar, a partir de fichas de persona: edad, región, escolaridad, si dicta por voz, errores de ortografía, relatos largos y desordenados, dos problemas mezclados e intentos de manipular al sistema.
- Se guardan en `puerta/ciego/`, fuera de los prompts. El script de evaluación solo imprime cifras agregadas, nunca los relatos.
- Horizonte B: el consultorio jurídico valida una muestra de 40. El mensaje ya está en `puerta/mensaje_consultorio.md`.

| Métrica | Meta | Comentario |
|---|---|---|
| Emergencias detectadas | **100 %** | Es una puerta, no un promedio |
| Error grave: ruta equivocada sin remitir | **≤ 3 %** | El error que hace daño |
| Acierto de ruta | ≥ 85 % | Meta que ya tenía el equipo |
| Remisión a persona | ≤ 25 % | Que no gane «remitir siempre» (76 %) |
| Preguntas por caso | ≤ 1 en promedio | |
| Normas o autoridades inventadas en el texto | **0** | Lo garantiza el verificador del paso 7 |
| Calidad de la respuesta (1 a 5) | ≥ 4 | Rúbrica: fiel, personal, clara (lectura fácil), dice qué hacer mañana |
| Tiempo de respuesta, p95 | ≤ 8 s | |

La calidad la puntúa un modelo juez con la rúbrica, y una persona del equipo revisa 30 a mano para confirmar que el juez no se equivoca.

## 4. Modelos

| Papel | Opción para hoy | Opción abierta (B) |
|---|---|---|
| Entender (paso 3) | Modelo alojado capaz: Qwen3-30B-A3B en Hugging Face u OpenRouter, o Claude Haiku con los créditos de Claude Community | Qwen3-4B ajustado (destilado), cuantizado a 4 bits: cabe en la GTX 1650 de 4 GB |
| Segunda opinión (paso 4) | `multilingual-e5-small` + regresión, ya en `puerta/` | e5 ajustado con SetFit sobre el conjunto de desarrollo |
| Filtro (paso 4) | Jev (`puerta/jev.py`) | Igual |
| Redactar (paso 6) | El mismo modelo alojado | El mismo Qwen3-4B, o seguir alojado si la calidad no alcanza |

La primera tarea de modelos es un **banco de comparación** sobre el conjunto ciego: 2 o 3 modelos alojados y 1 local, con las métricas de arriba. Se elige con cifras, no por reputación.

### Mejorar el modelo (horizonte B)

1. **Prompt y ejemplos a partir de errores**: cada fallo del conjunto de desarrollo se convierte en un ejemplo o en una aclaración del prompt. Nunca con casos del ciego.
2. **Destilación**: el mejor modelo alojado etiqueta 3.000 a 5.000 relatos sintéticos variados (hechos y ruta). Una persona revisa una muestra de 200. Con eso se ajusta Qwen3-4B con QLoRA en Colab o Kaggle (GPU T4 gratis). El resultado es un modelo abierto, barato, que corre en una máquina de la entidad y no manda relatos a terceros. Sirve en viabilidad y en datos personales.
3. **SetFit con e5**: clasificador pequeño entrenado con pocos ejemplos. Cuando no coincide con el modelo grande, se pregunta o se remite.
4. **Ciclo de mejora**: el botón «¿Qué está mal?» que ya existe guarda solo la ruta, el motivo y la versión del modelo, sin el relato. Una vez por semana se revisa y se agregan casos parecidos (inventados) al conjunto de desarrollo.

## 5. Una respuesta que sirva

Hoy la pantalla muestra la misma ficha para cualquier caso de la ruta: «Por qué», «Qué hacer» y «Qué llevar». Se cambia por esto:

1. **Lo que entendimos.** Una o dos frases con sus hechos: «Tu expareja no aporta para tus dos hijos desde marzo y no hay una cuota fijada». Con un enlace «¿Algo no es así?» que deja corregirlo y vuelve a calcular.
2. **Tu siguiente paso.** Una sola acción concreta, con la sede más cercana si dio el municipio: «Mañana ve a la Comisaría de Familia de Kennedy y pide una audiencia de conciliación por alimentos».
3. **Por qué esta puerta.** Escrito para su caso, con la norma enlazada al artículo de Croma.
4. **Qué llevar.** Filtrado por sus hechos: si no hay hijos en común, no pide registro civil. Lo que ya tiene, marcado.
5. **Si eso no funciona.** La alternativa de la ficha.
6. **Ficha completa.** Lo de hoy, plegado, para quien quiera todo.

Reglas de forma: tú, frases cortas, lectura fácil, como máximo unas 120 palabras visibles antes de la ficha. Escuchar, imprimir y compartir por WhatsApp siguen funcionando. Si el back falla, se muestra la ficha de hoy, como ahora.

**Verificador (paso 7):** el texto del modelo se revisa antes de mostrarlo. Cualquier autoridad, norma, teléfono o plazo que no esté en la ficha hace que se descarte el texto y se muestre la plantilla. Así una norma inventada no puede llegar a la pantalla, igual que hoy.

## 6. Piezas a construir

| Pieza | Archivo | Qué hace |
|---|---|---|
| API | `puerta/api.py` | `POST /v1/orientar` según `contrato/openapi.yaml`, más `hechos` y `texto` personal en la respuesta. CORS para el front |
| Entender | `puerta/hechos.py` | Prompt + llamada al modelo + validación del JSON de hechos |
| Decidir | `puerta/decidir.py` | Reglas sobre hechos, voto del clasificador, Jev, pregunta o remisión |
| Redactar y verificar | `puerta/redactar.py` | Prompt con ficha + RAG de normas (`rag_normas.py`) + hechos; verificador |
| Conjunto ciego | `puerta/ciego/`, `puerta/generar_ciego.py` | Generación con fichas de persona; script que solo da agregados |
| Banco | `puerta/banco.py` | Corre cada modelo sobre el ciego y escribe `puerta/BANCO.md` |
| Contrato | `contrato/openapi.yaml` | Agregar `hechos` y `texto` (opcionales: el front viejo sigue funcionando) |
| Front | `front/js/vistas/puerta.js`, `front/css/estilos.css` | La respuesta nueva de la sección 5 |
| Pruebas | `puerta/test_*.py`, `pruebas/integracion.mjs` | Verificador, decisión sobre hechos, contrato y tolerancia a fallos |

## 7. Cronograma

### Horizonte A · hoy

| Hora | Qué | Quién |
|---|---|---|
| 00:30–01:00 | Decisiones de la sección 8 | Equipo |
| 01:00–02:30 | En paralelo: conjunto ciego + banco; `hechos.py` + `decidir.py`; prototipo de la respuesta nueva en el front | Tres tareas en paralelo con la cascada; Claude revisa cada una |
| 02:30–04:00 | `redactar.py` + verificador + `api.py`; conectar el front | Claude + cascada |
| 04:00–05:30 | Banco sobre el ciego. Ajustar **solo** con el conjunto de desarrollo y volver a medir el ciego una vez al final | Claude |
| 05:30–07:00 | Despliegue y prueba en el navegador por HTTP, con captura y consola | Dev 3 + Claude |
| 07:00–09:00 | Cifras para el pitch (antes y después, en el ciego), ficha de transparencia actualizada | Producto |

Corte mínimo si el tiempo no alcanza: conjunto ciego + `api.py` con entender y decidir + respuesta nueva con «Lo que entendimos» y «Tu siguiente paso». La redacción libre puede quedar para B, con la ficha filtrada por hechos.

### Horizonte B · después del evento

| Semana | Qué |
|---|---|
| 1 | Validación del consultorio (40 casos). Banco ampliado. SetFit. |
| 2 | Destilación: etiquetado, revisión y QLoRA de Qwen3-4B. Comparar contra el alojado en el ciego. |
| 3 | Pruebas con 5 a 10 personas reales (sin guardar relatos). Ajustes de la respuesta. |
| 4 | WhatsApp ([PLAN_WHATSAPP.md](PLAN_WHATSAPP.md)), análisis de impacto algorítmico y ficha de transparencia final. |

## 8. Lo que hace falta de ustedes

1. **Qué modelo alojado se puede usar hoy y con qué presupuesto**: Claude API (créditos de Claude Community), OpenRouter ($10 de créditos) o Hugging Face PRO ($9). Esto contradice la decisión de PLAN_PUERTA de usar solo un modelo abierto. Propuesta: alojado hoy, abierto destilado en B, y contarlo así.
2. **Llaves** en `memecorp/.env` (ya está en `.gitignore`), nunca en el chat: la del modelo elegido y `JEV_API_KEY` si se mantiene Jev.
3. **Dónde corre el back**: el PC no es accesible desde internet ([DESPLIEGUE.md](DESPLIEGUE.md)). Opciones: Space de Hugging Face con Docker (requiere PRO), un VPS o el servicio que dé el evento.
4. **Horizonte B**: cuenta de Colab o Kaggle para la GPU, y el contacto del consultorio jurídico.

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| Un relato real sale hacia un proveedor externo | Anonimizar antes de enviar, aviso claro en la pantalla, no guardar relatos. En B, modelo propio. |
| El modelo inventa una norma o un plazo | Verificador del paso 7 y plantilla de respaldo. |
| Sobreajustar otra vez | El conjunto ciego no se mira; se mide una sola vez al final de cada ronda. |
| Latencia de dos llamadas al modelo | Entender produce poco texto; si pasa de 8 s, se muestra primero la decisión y luego el texto. |
| El proveedor se cae en la demo | El front ya cae a reglas locales; además, respuestas del ciego guardadas para mostrar. |
| No alcanza el tiempo del hackathon | Corte mínimo de la sección 7. |

## Resultados finales (13-dic-2026, ronda 5, etiquetas revisadas en `puerta/etiquetas_catalogo.csv`)

| Conjunto | n | Puerta correcta | Trámite | Con «¿te refieres a…?» |
|---|---|---|---|---|
| casos_dificiles | 20 | 85 % | 85 % | 90 % |
| casos_nuevos | 30 | 97 % | 97 % | 97 % |
| set_casos | 50 | 90 % | 90 % | 90 % |
| ciego (Reddit, nunca visto) | 78 | 68 % | 63 % | 78 % |

Unos 5 s por caso para entender (Qwen3-4B local); respuesta completa ~25 s. El conjunto ciego es el punto débil: la mayoría de sus errores son remisiones que la pregunta «¿te refieres a…?» recupera.

Despliegue público: túnel ngrok → `memecorp-web` (node `front/servidor.mjs` en el puerto 8080, sirve la release publicada y reenvía `/v1/*` al chat en 127.0.0.1:8092).

### Ronda 6: 476 casos (13-dic-2026)

Se sumaron 298 casos con dejar uno fuera (78 relatos reales de desarrollo, 150 sintéticos, 70 de entrenamiento): 230/298 puerta correcta (77 %), 251/298 con «¿te refieres a…?» (84 %). Total con los 178 anteriores: 374/476 (79 %), 404/476 con la pregunta (85 %).
