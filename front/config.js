// Único lugar donde se conecta el front con el back.
// api: ''  -> el front usa el motor de reglas local y datos sintéticos.
// api: 'https://mi-back' -> usa contrato/openapi.yaml; si falla, vuelve a lo local.
// Si el back no está en localhost ni en Hugging Face, agrega su dominio a connect-src en index.html.
// chat: dirección de puerta/chat.py (modelo local). Vacío -> solo reglas locales.
// presentacion: enlace de la barra amarilla (https://... o una ruta del mismo sitio). Vacío, el enlace no se muestra.
window.CONFIG = { api: '', chat: location.origin, tiempoMaximoMs: 60000, presentacion: '/presentacion/' };
