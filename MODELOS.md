# Modelos

## Regla vigente (13 de diciembre de 2026): Claude Haiku 5.5 en todo

- El único modelo de Claude del proyecto es `claude-haiku-5-5`. Vale para local, GitHub Actions y Render.
- Dónde se fija: `EXTRACT_MODEL` en [render.yaml](render.yaml) y en el panel de Render; el valor por defecto en [v2/engine/extract.mjs](v2/engine/extract.mjs) y en [v2/bench/run.mjs](v2/bench/run.mjs); el ejemplo en [.env.example](.env.example).
- Haiku 5.5 no tiene respaldo de modelo en el servidor: no se envía el parámetro `fallbacks` (con una lista da error 400). Si Claude rechaza (`stop_reason: refusal`) o falla, la V2 usa el extractor por palabras clave y lo dice en la respuesta.
- El esfuerzo va en `output_config.effort` (hoy `low`). No se usa `budget_tokens` ni `temperature`: en Haiku 5.5 dan error 400.
- Cambiar de modelo es una decisión del equipo: se actualizan todos los lugares de arriba en el mismo commit y se vuelve a correr `npm run bench:claude` en `v2/`.

---

## Investigación previa: modelos y límites · investigación del 12 de diciembre de 2026

Objetivo: un modelo abierto que responda en español sobre una base de normas y rutas (RAG), con costo cero o el mínimo posible.

## Límites gratuitos

- **[OFICIAL] Hugging Face Inference Providers:** la cuenta gratuita tiene $0 de créditos mensuales. PRO ($9/mes) incluye $2. https://huggingface.co/docs/inference-providers/pricing
- **[OFICIAL] Spaces con Gradio o Docker:** requieren PRO. Los estáticos son gratis. Una cuenta gratis puede tener hasta 2 Spaces con ZeroGPU. https://huggingface.co/docs/hub/spaces-overview y https://huggingface.co/docs/hub/spaces-zerogpu
- **[OFICIAL] CPU Basic en Spaces:** 2 vCPU y 16 GB de RAM, gratis, pero se duerme sin uso. Muy lento para un LLM instruct.
- **[OFICIAL] OpenRouter, modelos `:free`:** 20 solicitudes por minuto. Tope diario de 50 sin compras, y de 1.000 después de comprar $10 en créditos (una sola vez). https://openrouter.ai/docs/api-reference/limits
- **[3ROS] Groq:** plan gratuito con límites por modelo que hay que revisar en la consola. Una guía de terceros habla de un recorte a 100 al día desde el 14 de diciembre; no confirmado.

**Conclusión:** no hay API gratuita de Hugging Face para este demo. Las opciones reales son: OpenRouter con `:free` (y $10 de créditos si se necesitan más de 50 llamadas), un modelo que el equipo aloje en un Space o en una máquina propia, o PRO.

## Candidatos

| Modelo | Tamaño | Licencia | Español | Dónde se sirve |
|---|---|---|---|---|
| [Qwen3-30B-A3B-Instruct-2507](https://huggingface.co/Qwen/Qwen3-30B-A3B-Instruct-2507) | 30,5B total, 3,3B activos | Apache-2.0 | No nombrado en la tarjeta | OpenRouter (de pago) |
| [Qwen2.5-72B-Instruct](https://huggingface.co/Qwen/Qwen2.5-72B-Instruct) | 72,7B | Licencia Qwen (términos por leer) | Nombrado entre más de 29 idiomas | OpenRouter (de pago) |
| [Llama-3.3-70B-Instruct](https://huggingface.co/meta-llama/Llama-3.3-70B-Instruct) | 70B | Llama 3.3 Community (uso comercial con condiciones; mostrar "Built with Llama") | Español oficial | Proveedores de HF (de pago) |
| [gemma-3-27b-it](https://huggingface.co/google/gemma-3-27b-it) | 27B | Términos Gemma (aceptación previa) | Más de 140 idiomas | Proveedores de HF (de pago) |
| [Mistral-Small-3.2-24B-Instruct-2506](https://huggingface.co/mistralai/Mistral-Small-3.2-24B-Instruct-2506) | 24B | Apache-2.0 | No confirmado | Ningún proveedor |
| [salamandra-7b-instruct](https://huggingface.co/BSC-LT/salamandra-7b-instruct) | ~8B | Apache-2.0 | Fuerte en español (16 % del corpus). Métricas modestas (XQuAD-es 36,2). | Ningún proveedor; se aloja propio |

## Recomendación para la prueba de 20 casos

1. **Qwen3-30B-A3B-Instruct-2507:** licencia limpia, pocos parámetros activos y rendimiento multilingüe reportado. Probarlo por OpenRouter es lo más rápido.
2. **Salamandra-7B-Instruct:** la opción más centrada en español y con licencia limpia, pero hay que alojarla. Si el equipo no tiene GPU, no es viable en el demo.

Si se prefiere una API de pago rápida, Llama-3.3-70B es la más directa para integrar, aunque no es gratis.

## Lo que falta confirmar

- Términos de licencia de Qwen y de Gemma para uso en hackathon.
- Límites reales del plan gratuito de Groq y de OpenRouter en el día del evento.
- Desempeño en español de Qwen3 (la tarjeta no lo menciona). La prueba de 20 casos lo resuelve.
- Modelos más nuevos que aparecen en el listado de tendencia del Hub; no revisados.

## Decisión del equipo

Antes de la prueba hay que decidir: (a) pagar $10 en OpenRouter, (b) pagar PRO ($9/mes), o (c) alojar un modelo propio si alguien tiene GPU.
