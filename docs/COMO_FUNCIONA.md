# Cómo funciona «¿A qué puerta toco?»

Una persona cuenta su problema con sus palabras. El sistema le dice a qué oficina ir, por qué, qué llevar, qué decir al llegar, qué pasa si le resuelven o no, y le muestra la sede más cercana en el mapa. Todo corre en un solo computador: el modelo de lenguaje, los datos y el sitio. **Orienta, no asesora.**

## Diagrama

```mermaid
flowchart TD
    P([Persona en el celular]) -->|cuenta su problema| F

    subgraph Navegador["Navegador (front/)"]
        F[Chat ¿A qué puerta toco?]
        G[Ubicación al entrar<br/>redondeada a ~100 m]
        R[Reglas locales<br/>clasificador.js]
        A[Anonimizar<br/>quita teléfonos, cédulas, correos]
        F --> G
        F --> R
        R -->|peligro| L1[Líneas 123 / 155 / 141 / 106<br/>el relato no sale a la red]
        R -->|sin peligro| A
    end

    A -->|HTTPS| T[Túnel ngrok]
    T --> S[servidor.mjs<br/>sitio + reenvío /v1]
    S --> C

    subgraph Back["Este PC (puerta/chat.py)"]
        C[Orquestador del chat]
        C --> RG[Riesgo: vida, menor, peligro<br/>antes del modelo]
        C --> E5[multilingual-e5-base<br/>5 trámites candidatos<br/>4 casos parecidos]
        E5 --> Q[Qwen3-4B-Instruct local<br/>llama.cpp + Vulkan, GTX 1650<br/>salida JSON con esquema]
        Q --> CF[Confianza por logprobs<br/>baja → «¿te refieres a…?» o remitir]
        CF --> PR[Preguntas que faltan<br/>golpes, acuerdo, edad…]
        PR --> RD[Redacción para alguien sin experiencia<br/>paso a paso, qué decir, qué llevar]
        RD --> V[Verificador<br/>sin números, leyes ni oficinas<br/>que la ficha no tenga]
        V --> OP[Todas las opciones en pestañas<br/>cómo va tu caso, qué falta,<br/>si sale bien, si no]
        C --> SG[Seguimiento<br/>«ya fui y me pidieron otro papel»]
    end

    subgraph Datos["Datos con fuente"]
        FI[(30 fichas de trámites<br/>autoridad, normas, pasos, documentos)]
        SE[(4.571 sedes oficiales<br/>datos.gov.co)]
        N[(Normas verificadas en SIDN<br/>p. ej. Ley 2220 de 2022)]
    end

    FI --> C
    SE --> C
    N --> FI
    OP --> F
    SG --> F
```

## Lo que usamos por debajo

| Pieza | Qué hace | Dónde |
|---|---|---|
| **Qwen3-4B-Instruct-2507** (Q4_K_M, 2,4 GB) | Entiende el relato, elige el trámite entre candidatos, hace las preguntas que faltan y redacta en lenguaje sencillo | `llama.cpp` (Vulkan) en la GTX 1650 de este PC, unidad `memecorp-qwen` |
| **multilingual-e5-base** | Busca los 5 trámites más parecidos y los 4 casos etiquetados más cercanos como ejemplos | dentro de `puerta/chat.py` |
| **Capa entrenada (bge-m3 + regresión logística)** | Experimento de clasificador propio: 76 % de acierto de ruta frente a 25–33 % de la base | `puerta/capa_entrenada.py`, [resultados](../puerta/RESULTADOS_CAPA.md) |
| **Reglas del navegador** | Detectan peligro sin enviar el relato y sugieren ruta cuando están seguras | `front/js/motor/` |
| **Fichas de trámites** | La autoridad, las normas y los pasos salen de aquí, nunca del modelo | `puerta/tramites/*.json` |
| **Sedes** | Comisarías, Fiscalía, Policía, ICBF, inspecciones, conciliación, consultorios, casas de justicia, notarías | `puerta/datos/sedes.json` (datos abiertos) |
| **Croma (SIDN, SUIT)** | Verificar el texto de las normas citadas | consultas durante el desarrollo |
| **Firecrawl** | Reunir relatos reales anonimizados para probar con casos nunca vistos | `puerta/casos_reales/` |
| **Verificador** | Rechaza texto del modelo con plazos, cifras, enlaces, leyes u oficinas que la ficha no respalde; entonces usa la plantilla de la ficha | `verificar()` y `autoridades_ok()` en `chat.py` |
| **systemd de usuario** | Mantiene vivos el modelo, el chat, el sitio y el túnel; límites de memoria para que el kernel no mate al modelo | `memecorp-qwen`, `memecorp-chat`, `memecorp-web`, `memecorp-tunel` |
| **GitHub Actions + runner en este PC** | Corre las pruebas y, si pasan, publica el sitio | `.github/workflows/deploy.yml` |
| **ngrok** | Saca el sitio a internet desde este PC | https://starr-priceable-lisha.ngrok-free.dev |

## Cómo se mide

`puerta/evaluar_chat.py` corre el flujo completo (reglas del navegador + modelo local) sobre conjuntos etiquetados y cuenta si la autoridad es la correcta, con y sin la pregunta «¿te refieres a…?». Se mide con casos que el modelo nunca usó y con dejar uno fuera sobre los casos de ejemplo.

```bash
cd puerta && .venv/bin/python evaluar_chat.py ../pruebas/casos_nuevos.csv set_casos.csv
```

Otras pruebas que corren en cada cambio:

- 24 pruebas del back (`puerta/test_chat.py`): riesgo y falsos positivos, verificador, preguntas, sedes, seguimiento, emergencia aunque el modelo falle.
- 9 pruebas de integración del front (`pruebas/integracion.mjs`): un riesgo para la vida no sale a la red, el relato sale sin teléfono, cédula ni correo, entre otras.
- Evaluación de las reglas (`pruebas/evaluar.mjs --min 0.85`): 100 casos, bloquea el despliegue si baja de 85 %.

Tiempos: entender un caso toma unos 5 s; la respuesta completa, unos 25 s; cada opción extra, de 6 a 15 s. Todo por debajo de los 2 minutos del reto.

**Lo que sigue:** medir con un conjunto etiquetado por el consultorio jurídico, como pide el reto.

## Cuidados

- **Peligro primero:** el riesgo se revisa en el navegador y en el back, antes del modelo, y las líneas de ayuda salen aunque el modelo falle.
- **Datos personales:** el relato se anonimiza antes de salir del navegador; el back no escribe relatos en los registros; la ubicación se redondea y no se guarda.
- **Sin inventos:** autoridad, normas y pasos vienen de fichas con fuente oficial; lo que redacta el modelo pasa por el verificador.

## Correrlo

```bash
systemctl --user start memecorp-qwen memecorp-chat memecorp-web memecorp-tunel
```

Más detalle: [PLAN_MODELO.md](../PLAN_MODELO.md) (decisiones y rondas de mejora), [DESPLIEGUE.md](../DESPLIEGUE.md), [arquitectura](ARQUITECTURA.md).

## Puertas y estadísticas en la V2

- **Puertas en la portada:** la V2 tiene la misma portada de la V1 (`#/`), y el chat está en `#/puerta`. En la portada están las 5 puertas del reto, con el mismo dibujo y el mismo texto «qué atiende» de la V1. Al tocar una, se muestra también el sello de la norma de las reglas del motor que mandan a esa puerta (`GET /api/puertas`, según `v2/bench/mapa-puertas-v1.json`, equivalencias pendientes de visto bueno jurídico). Es información preliminar: la puerta de cada caso la sigue decidiendo el motor de reglas.
- **Estadísticas:** la V2 tiene la misma pestaña de la V1. Lee en solo lectura la tabla `casos` de ClickHouse, que llena la V1, con el mínimo de 5 y el redondeo a 5 (`v2/stats/estadisticas.mjs`). Los casos de la V2 viven en Neon (`decision_log`) y todavía no se suman a este tablero.

## Cómo se ve la evidencia (V2)

Cada paso de la respuesta lleva un **sello de la norma**, una pastilla siempre visible:
- Muestra la ley, el artículo, cuántas citas más respaldan el paso y un ✓.
- El ✓ significa que la cita se comprobó palabra por palabra contra el texto oficial guardado. El motor no arranca si alguna cita no aparece literal (`v2/rules/sources.mjs`).
- Al tocar el sello se abre la ficha con la cita exacta. Al pie dice «Copiada tal cual del texto oficial», la fecha de consulta y un enlace al texto oficial.
- Ya no hay línea de conteo bajo la autoridad («Respaldado por N citas…»): los sellos de cada paso y «Por qué te dimos esta respuesta» ya muestran el respaldo.
- Con riesgo y respuesta completa, el aviso «Primero, tu seguridad» solo trae el aviso y la línea 122; los pasos (Comisaría, Fiscalía) salen una sola vez, en «Qué hacer». Si el motor todavía pregunta o remite a una persona, el aviso sí lleva los pasos.

**Regla de diseño:** solo se destacan la puerta, los pasos y los sellos, y la alerta de seguridad cuando aplica. Lo demás va en gris y plegado: por qué, hechos entendidos, datos técnicos y aviso legal.
