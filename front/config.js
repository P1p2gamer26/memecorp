// Único lugar donde se conecta el front con el back.
// api: ''  -> el front usa el motor de reglas local y datos sintéticos.
// api: 'https://mi-back' -> usa contrato/openapi.yaml; si falla, vuelve a lo local.
// Si el back no está en localhost ni en Hugging Face, agrega su dominio a connect-src en index.html.
// presentacion: enlace de la barra amarilla. Vacío, el enlace no se muestra.
window.CONFIG = { api: '', tiempoMaximoMs: 20000, presentacion: 'https://memecorp.lanzamiento.netlify.com' };
