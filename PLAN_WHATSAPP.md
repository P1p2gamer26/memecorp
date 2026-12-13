# Plan: orientación por WhatsApp

Objetivo: que una persona escriba a un número de WhatsApp normal, como en cualquier chat, y reciba la misma orientación que hoy da el front («¿A qué puerta toco?»).

## Lo que hay hoy

- `front/` es un sitio estático. `front/servidor.mjs` solo sirve archivos; no hay API.
- `puerta/motor.py` tiene `orientar(relato)`, que decide la ruta. Hoy solo lo llama `puerta/evaluar.py`, un script por lotes.
- `contrato/openapi.yaml` define `POST /v1/orientar`, pero ese endpoint **no existe todavía**. Es la pieza que falta.
- El PC no es accesible desde internet (FortiGate; ngrok falla, ver [DESPLIEGUE.md](DESPLIEGUE.md)).

## Decisión clave: WhatsApp no da «un número de bot»

No hay forma oficial de poner un bot en un número personal de WhatsApp ni en un chat normal. Las opciones reales:

| Opción | Qué es | Pros | Contras |
|---|---|---|---|
| **A. WhatsApp Cloud API de Meta** (recomendada) | Número de empresa conectado a una app de Meta. Gratis para probar con un número de prueba que Meta da | Oficial, estable, sin riesgo de baneo | Requiere app en Meta for Developers, verificación del negocio para producción, webhook público |
| B. Proveedor (BSP): Twilio, 360dialog, Infobip… | Igual que A, pero con panel y soporte | Setup más rápido, a veces más fácil con número colombiano | Costo extra; una capa más |
| C. Librerías no oficiales (Baileys, whatsapp-web.js) | Simulan WhatsApp Web | Gratis | **Viola los términos de Meta**, el número puede ser bloqueado, y no sirve para un servicio público |

**Recomendación: A.** Empezar con el número de prueba de Meta, pasar a un número real cuando el flujo esté listo.

## Costos y reglas (verificado en la documentación pública de Meta, dic 2026)

- Meta cobra **por mensaje** desde el 1 de julio de 2025, por categoría y país. Confirmar la tarifa de Colombia en la página de precios antes de lanzar.
- Dentro de la **ventana de 24 horas** (desde el último mensaje del usuario), las respuestas de servicio son texto libre. Una conversación de orientación cabe ahí.
- Fuera de la ventana solo se pueden mandar **plantillas aprobadas**. Un bot de consulta no necesita plantillas si siempre responde al usuario.
- El número de prueba solo envía a un número limitado de destinatarios registrados. Para público abierto hace falta un número real y verificación del negocio.
- Un número ya usado en WhatsApp personal hay que migrarlo o usar un chip nuevo. Conviene un chip nuevo.

## Arquitectura

```
Usuario (WhatsApp)
   │  mensaje
   ▼
Meta Cloud API ──POST webhook──▶  servicio whatsapp (HTTPS público)
                                     │ 1. valida firma X-Hub-Signature-256
                                     │ 2. hay_riesgo(texto) → responde 123 y corta
                                     │ 3. orientar(texto)  ← mismo motor que el front
                                     │ 4. formatea respuesta corta
                                     ▼
                         Graph API POST /{phone_id}/messages
```

Idea central: **un solo motor, dos canales**. Se implementa `POST /v1/orientar` una vez (según el contrato) y lo usan el front y el webhook de WhatsApp.

## Pasos

### Fase 0: decisiones (1 día, del usuario)
1. Confirmar opción A (Meta directo) o B (BSP).
2. Conseguir un chip nuevo para el número real (cuando toque).
3. Dónde corre el webhook: ver paso 4.
4. Quién será el responsable de datos (Ley 1581 de 2012) y el texto del aviso de privacidad.

### Fase 1: API y motor (1–2 días)
1. `puerta/api.py`: servidor mínimo (FastAPI o `http.server`) con `POST /v1/orientar` según `contrato/openapi.yaml`. Llama a `orientar()`.
2. Test: `pruebas/integracion.mjs` apuntando a esa API. Umbral de `evaluar.mjs` en 0.85.
3. Conectar `front/config.js` a la API. El front ya cae a reglas locales si falla.

### Fase 2: webhook de WhatsApp (2–3 días)
1. Endpoint `GET /webhook`: responde el `hub.challenge` cuando `hub.verify_token` coincide.
2. Endpoint `POST /webhook`:
   - Verificar `X-Hub-Signature-256` con el App Secret. Sin firma válida, 403.
   - Responder **200 de inmediato** y procesar en segundo plano. Meta reintenta si tarda, y el motor puede tardar más de 20 s con el modelo.
   - Ignorar estados de entrega (`statuses`) y mensajes que no son texto (por ahora responder «Escribe tu caso en texto»).
   - Deduplicar por `message.id` (Meta puede reenviar).
3. Responder con `POST https://graph.facebook.com/vXX/{phone_number_id}/messages` usando un token **permanente** (System User), no el temporal de 24 h.
4. Orden fijo: riesgo (123) antes que cualquier otra cosa. Es lo que ya hace `hay_riesgo()`.
5. Mensaje de bienvenida la primera vez: qué es, que **no es oficial**, qué datos se guardan, y cómo salir.
6. Test: payloads de ejemplo de Meta guardados en `pruebas/whatsapp/` y firma calculada. Sin red.

### Fase 3: memoria de conversación (1 día, opcional al inicio)
- Versión 1: cada mensaje se orienta solo. Sin estado.
- Versión 2: guardar por número los últimos mensajes y la ruta propuesta, para aclarar («¿y si es en Bogotá?»). Usar SQLite local, con borrado a las 24 h.
- No guardar el número en claro en logs: hash.

### Fase 4: hosting público del webhook (1 día)
El webhook necesita una URL HTTPS pública. Opciones:
1. **Servicio en la nube** (Render, Railway, Fly.io o similar): lo más simple y no depende del FortiGate. Recomendado.
2. Cloudflare Tunnel (`cloudflared`): probar; puede fallar igual que ngrok si el FortiGate intercepta certificados.
3. Redirección de puertos en el router: depende de la red y de la IP pública `201.234.181.226`, que puede cambiar.

El sitio estático puede seguir en el PC; solo el webhook va a la nube.

### Fase 5: pruebas y salida (2 días)
1. Número de prueba de Meta, con 2–3 celulares registrados: casos de `set_casos.csv` y de `set_casos_nuevos_borrador.csv`.
2. Casos de riesgo: «me van a matar», «quiero morirme». Deben responder el 123 **siempre**.
3. Revisar la consola y los logs: no deben aparecer relatos ni números completos.
4. Pasar a número real: verificación del negocio en Meta, nombre visible, y textos aprobados.

## Riesgos que hay que cerrar antes de publicar

- **Parecer oficial.** Es un prototipo ("No es un sitio oficial del Estado"). El nombre visible en WhatsApp y el primer mensaje deben decirlo. No usar escudos ni nombres de entidades.
- **Datos personales.** Un relato de violencia o deuda es dato sensible. Mínimo: aviso de privacidad, borrado a las 24 h, sin logs de texto.
- **Orientación jurídica.** El motor ya dice que no da consejo jurídico. Mantener esa frase en cada respuesta corta, no solo en la bienvenida.
- **Motor con latencia.** Hugging Face puede tardar o caer. Si falla, responder las reglas locales (`orientar` ya cae a reglas) y decirlo.

## Lo que necesito del usuario

1. Opción A (Meta directo) o B (proveedor).
2. Un número celular nuevo para el número real, cuando lleguemos a la fase 5.
3. Un token de Hugging Face y la URL donde quieres el webhook (o aceptar Render/Railway).
4. Un correo o cuenta de Meta Business para crear la app.

## Estimado

Fases 1–2 para un prototipo que responde por WhatsApp de prueba: unos 3–5 días de trabajo. Fases 3–5 y verificación en Meta: otra semana, sobre todo por trámites.
