# Arquitectura e interoperabilidad

Propuesta del 12 de diciembre de 2026. Lo marcado **[HECHO]** funciona en esta rama. Lo marcado **[FALTA]** es diseño.

## Vista general

```mermaid
flowchart LR
  P[Persona] --> F[Front estático<br/>front/]
  F --> S[servicio.js<br/>única salida a la red]
  S --> R[Motor de reglas<br/>en el navegador]
  S -- contrato/openapi.yaml --> A[Agente orientador<br/>modelo abierto]
  A --> J[Filtro de confianza<br/>Jev]
  T[(Tabla de rutas<br/>revisada por personas)] --> R
  T --> A
  S --> D[datos.gov.co<br/>sedes]
  S -- contrato/openapi.yaml --> H[Back de procesos]
  H --> C[Conectores con límite<br/>de velocidad]
  C --> X[Servidor de Seguridad<br/>X-Road]
  X --> E[MinJusticia, Rama Judicial,<br/>Consejo de Estado]
```

| Pieza | Estado | Responsable |
|---|---|---|
| Front, accesibilidad y adaptador | **[HECHO]** | Dev 2 |
| Motor de reglas, tabla de rutas y pruebas | **[HECHO]** | Producto y Dev 1 |
| Búsqueda de sedes en datos.gov.co | **[HECHO]** | Dev 3 |
| Tablero de procesos con datos inventados | **[HECHO]** | Dev 2 |
| Agente orientador y filtro de confianza | **[FALTA]** | Dev 1 y Dev 2 |
| Conectores reales de procesos | **[FALTA]** | Dev 3 |
| X-Road | **[FALTA]** Depende de una entidad vinculada | Entidad y Dev 3 |

## Cómo se conecta el agente

1. Implementar `POST /v1/orientar` según [contrato/openapi.yaml](../contrato/openapi.yaml). Las instrucciones del modelo están en [prompts/orientador.system.md](../prompts/orientador.system.md).
2. Permitir CORS desde el origen del front, con los encabezados `content-type` y `x-perfil-prueba`.
3. Poner la dirección en `front/config.js`. No hay que tocar nada más.
4. Medir: `node pruebas/evaluar.mjs --api http://localhost:8000 --min 0.85`.

El front está preparado para un back que falla. `node pruebas/integracion.mjs` comprueba que tolera errores, demoras, respuestas que no son JSON y rutas inventadas.

## Decisiones

**El peligro no pasa por el modelo.** Las reglas corren en el navegador antes de cualquier llamada. Si hay riesgo, la respuesta es inmediata y funciona aunque el back esté caído.

**El modelo elige, no redacta.** Devuelve el identificador de una ruta. El nombre de la autoridad, la norma y los pasos salen de la tabla. Así una norma inventada por el modelo no puede llegar a la pantalla.

**Recuperación, no entrenamiento.** Se mantiene la decisión del equipo en [PLAN_PUERTA.md](../PLAN_PUERTA.md): si cambia una norma, se corrige la tabla. Las respuestas de Croma no se guardan ni se usan para ajustar un modelo hasta aclarar sus términos de uso.

**Front sin compilación ni dependencias.** Cabe en un Space estático gratuito de Hugging Face y no trae paquetes de terceros que auditar.

**Estadísticas de la V2 desde ClickHouse, solo lectura.** La pestaña Estadísticas de la V2 (`v2/stats/estadisticas.mjs`) consulta la misma tabla `casos` de ClickHouse que llena la V1, con una credencial que solo lee y los mismos agregados (mínimo 5 y redondeo a 5). La V2 guarda sus decisiones en Neon y no escribe en ClickHouse. Las coordenadas y los títulos van en `v2/stats/estadisticas-base.json` porque Render solo despliega `v2/`.

**Una sola base analítica.** Para guardar resultados de pruebas basta una de las dos que el equipo ha considerado, MotherDuck o ClickHouse. Guarda identificador del caso, ruta esperada, ruta obtenida, tiempo y versión del modelo. Nunca el relato de una persona real.

## Conectores de procesos

La idea inicial era que agentes entraran a cada plataforma con la cuenta del abogado. Se cambió por tres razones: guardar contraseñas ajenas es un riesgo alto, el reto pide no evadir permisos y pide no hacer consultas masivas.

| Fuente | Método | Autorización |
|---|---|---|
| CPNU | Consulta pública, un radicado a la vez | Ninguna |
| Publicaciones Procesales | Lectura de la página del despacho del proceso | Ninguna |
| SAMAI | API simulada en el prototipo | En la plataforma oficial |
| SGDE | Solo si el enlace recibido abre, venció o pide permiso | Enlace del abogado |
| Correo | Solo mensajes de dominios de la Rama Judicial; sintéticos en el prototipo | Permiso revocable, de solo lectura |
| SIUGJ | Fuera del prototipo, según el reto | No aplica |

Reglas para todos los conectores:

- Una consulta cada 3 segundos. Con una consulta por proceso, 200 procesos toman unos 10 minutos y 400, unos 20. El límite es una propuesta; hay que acordarlo con cada entidad.
- Respetar `robots.txt` y términos de uso. Si una fuente pone un CAPTCHA o bloquea, el conector se detiene y lo muestra. No lo esquiva.
- Guardar solo metadatos: radicado, despacho, fechas, estado y enlace oficial. Nunca el contenido del expediente.
- Descartar los procesos con reserva antes de guardarlos.
- No calcular términos. El aviso no reemplaza la notificación judicial.

## X-Road

Colombia usa X-Road como plataforma de interoperabilidad, articulada por la Agencia Nacional Digital. **El miembro de la plataforma es la entidad pública, no MemeCorp.** MemeCorp entrega un servicio listo para publicarse detrás del Servidor de Seguridad de la entidad.

| Requisito | Cómo lo cumple el diseño | Estado |
|---|---|---|
| Servicio REST o SOAP | REST con contrato OpenAPI 3.0 | **[HECHO]** |
| Identificar a quien consume | `X-Road-Client: instancia/GOV/codigo/subsistema` | **[FALTA]** Lo asigna la plataforma |
| Firma, sello de tiempo y registro | Los hace el Servidor de Seguridad | **[FALTA]** |
| Lenguaje común de intercambio | Asociar cada campo del contrato a su elemento del estándar | **[FALTA]** |
| Ambientes de prueba, preproducción y producción | Cuatro servidores según la guía: pruebas, preproducción y dos en producción | **[FALTA]** |
| Certificados | Los tramita la entidad | **[FALTA]** |

Ejemplo de una llamada cuando la entidad esté vinculada:

```http
POST https://servidor-de-quien-consume/r1/CO/GOV/CODIGO/HUB-JUSTICIA/orientar/v1/orientar
X-Road-Client: CO/GOV/CODIGO-CONSUMIDOR/SUBSISTEMA
Content-Type: application/json

{"relato":"El vecino pone música toda la noche","respuestas":{}}
```

`CO`, los códigos y los subsistemas son ejemplos. Los valores reales los entrega la plataforma.

Orden sugerido: acuerdo de vinculación de la entidad, lenguaje común, ambiente de pruebas, certificados y salida a producción.

## Seguridad

- Política de contenido estricta en `front/index.html`: solo se permite salir a los dominios listados.
- Los datos que llegan de fuera se escapan antes de mostrarse.
- Teléfonos, correos, documentos y direcciones se borran del relato antes de enviarlo. La detección es por patrones y **no reconoce nombres propios**; por eso la pantalla pide no escribirlos.
- El ingreso es simulado. En producción usa Autenticación Digital y el back valida el token; el encabezado `x-perfil-prueba` debe rechazarse.
