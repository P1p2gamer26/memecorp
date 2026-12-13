# Mejoras para la V2: motor-reglas 2.1.0 (13 dic 2026)

La V2 tiene hoy las reglas de **motor-reglas 2.0.0 / normas 1.1.0** (`v2/rules/rulesets/2.0.0.json`, motor `engine/decide2.mjs`).
Este documento recoge lo que se hizo y se probó después en `motor-reglas`, para llevarlo a la V2.
Nada de esto está aplicado todavía en la V2.

Archivos de esta carpeta:

| Archivo | Qué es |
|---|---|
| `contactos-2.1.0.json` | Catálogo de entidades de contacto, qué reglas las usan, las 6 anclas nuevas (texto oficial copiado tal cual) y los canales web oficiales. |
| `contactos.mjs` | Implementación de referencia de la consulta en vivo, tal como corre en motor-reglas. Importa `croma.mjs` y `extractos.mjs` de motor-reglas: hay que adaptarla a `v2/engine` y `v2/sources`. |

---

## 1. Cómo contactar, con consulta en vivo (nuevo en 2.1.0)

**Qué pidió la usuaria:** que el motor consulte en las fuentes oficiales a dónde llamar y si se puede denunciar en línea. Eligió que la consulta sea **en vivo**, al responder, y no un catálogo aprobado a mano.

**Diseño:**

1. **Qué entidad contactar va versionado con las reglas, con su ley.** Cada regla lleva `contactos: [...]` y el catálogo está en `config.contactos`. Cada entidad trae:
   - su búsqueda en SIGEP;
   - sus canales web;
   - la ley que dice por qué es esa entidad.

   El motor no carga si falta la ley o el canal.

   | Entidad | Búsqueda en SIGEP | Ley que la vincula |
   |---|---|---|
   | Comisaría de Familia | alcaldía del municipio | Ley 2126, art. 3 (dependencias del orden municipal o distrital) y art. 30 lit. c (la alcaldía debe dar medios telefónicos y virtuales 24/7) |
   | Inspección de Policía | alcaldía del municipio | Ley 1801, art. 206 par. 2 ("Cada alcaldía tendrá el número de inspectores de Policía…") |
   | Defensoría de Familia | ICBF | Ley 1098, art. 79 ("Son dependencias del Instituto Colombiano de Bienestar Familiar") |
   | Fiscalía | Fiscalía General de la Nación | Ley 906, art. 66 |
   | SIC | Superintendencia de Industria y Comercio | Ley 1480, art. 58 num. 1 |
   | Superfinanciera | Superintendencia Financiera | Ley 1480, art. 57 |
   | Ministerio del Trabajo | Ministerio del Trabajo | Ley 1610, art. 7 (modifica el CST art. 486 num. 2) |
   | Procuraduría | Procuraduría General de la Nación | Ley 2220, art. 46 |

   Usan contactos 18 reglas: violencia, delitos, alimentos, custodia, unión marital, desalojo, convivencia, consumo, financiero, laboral y entidad pública. El detalle está en `contactos-2.1.0.json`.

2. **Lo que se consulta en vivo** (`consultarContactos(decision, hechos, base)`):
   - **Datos de la entidad:** teléfono, correo, dirección y web, desde **SIGEP II vía Croma** (`/co/sigep/entities-search/v1`). Para comisarías e inspecciones se busca la **alcaldía** del municipio, filtrando por naturaleza jurídica "ALCALDÍA".
   - **Canal en línea:** se lee hoy la página oficial .gov.co y se busca el enlace o la frase del canal: Denuncia Fácil, línea 122, sedes de la Fiscalía, demandas y modelo de reclamo de la SIC.
     - Si aparece, el canal sale con `verificado: <hoy>`.
     - Si la página no abre, sale con la fecha de la última verificación y lo dice.
     - Si la página abre pero el canal ya no está, se advierte que no se use sin confirmarlo.
   - **Juzgado y Personería del municipio:** el juzgado por la Rama Judicial (emails-search) y la Personería por SIGEP.

3. **Caché diaria:** SIGEP permite **100 consultas cada 24 h** y Croma actualiza su copia una vez al día, así que cada resultado se guarda y se reutiliza el mismo día. Los errores no se guardan.

4. **Faltas sin inventar:** si falta el municipio, la entidad municipal sale con "Dime en qué municipio estás para buscar el contacto".

**Prueba en vivo (13 dic):**
- Las 8 entidades se encontraron en SIGEP.
- Denuncia Fácil y la línea 122 están verificadas hoy en fiscalia.gov.co.
- Las pruebas gastaron unos 16 créditos de Croma.

**Para portarlo a la V2:**
- agregar `contacts` a las reglas y `config.contacts` al ruleset 2.1.0, con su `legalBasis` (sourceId + quote);
- registrar las 6 anclas nuevas en `v2/sources`;
- poner la consulta en vivo en el servidor, nunca en el front, porque la llave de Croma no sale del servidor;
- mostrar en el front un bloque "¿Cómo contacto?".

**Cuidado con los datos de SIGEP:** son los que registró cada entidad. Por ejemplo, el correo de la Alcaldía de Cali es `HACIENDA@CALI.GOV.CO` y la web del Ministerio del Trabajo apunta a su página de datos abiertos. Conviene mostrarlos como "contacto general de la entidad".

---

## 2. Versionado de reglas y ley (ya en motor-reglas; revisar si la V2 lo tiene igual)

- **Cada regla lleva escrita su ley** (`leyes`: norma, artículo y frases `dice`). Si no coincide con `normas.json`, el motor no carga.
- **`normas.json` lleva una huella SHA-256 por texto oficial.** Si se vuelve a descargar un texto distinto, el motor no carga hasta que una persona lo revise y suba la versión.
- **`sync-normas.mjs` (Croma) ya no cambia la base:** deja una propuesta en `datos/propuestas/`. Las reglas y la ley se cambian solo a mano.
- **Cada respuesta dice con qué versiones se calculó** (`versiones`).

---

## 3. Casos probados en esta sesión (para el set de pruebas de la V2)

| Relato | Motor 2.1.0 | Observación |
|---|---|---|
| "Mi ex me golpea y no me da dinero para los niños" | `VIOLENCIA`, urgente, confianza 0,86, 0 preguntas. Ruta de 3 pasos: medida de protección en la Comisaría, denuncia en la Fiscalía y **cuota provisional** por el comisario (Ley 2126, art. 13 num. 10). Contactos: Fiscalía con Denuncia Fácil y 122 verificados en vivo; Comisaría pide el municipio. | Correcto. Faltan la línea 123 y la cuota definitiva (ver §4). |
| "Vendí mi coche en Marketplace y no me han pagado" | Pregunta si hay título valor. **Sin título:** `DEUDA_SIN_TITULO`, primero conciliar y luego el juez de pequeñas causas (35 M = 20 SMMLV), 3 preguntas. **Con pagaré o cheque:** `DEUDA_TITULO_VALOR`, demanda ejecutiva sin conciliar, 2 preguntas. | El jurado no dio una respuesta esperada para este relato. No detecta una posible **estafa** (ver §4). |
| H02 "Le vendí la moto a un señor y me quedó debiendo 3 millones, me firmó una letra." | `DEUDA_TITULO_VALOR`, 0 preguntas. Juez de Pequeñas Causas y Competencia Múltiple (o Civil Municipal), única instancia; demanda ejecutiva sin conciliar (CGP arts. 422, 25 y 17; Ley 2220, art. 68). | Coincide con lo esperado en `puerta/casos/casos.yaml`, pero ese esperado lo escribió el equipo (`verificado: false`), no el jurado. |

Propuesta: agregar el relato del Marketplace a `casos.yaml` con sus dos escenarios, marcado `verificado: false`, para la revisión del consultorio jurídico.

---

## 4. Mejoras pendientes (backlog)

1. **Posible estafa en deudas por venta:** agregar a las reglas de deuda la pregunta "¿Te engañaron para quedarse con el bien (por ejemplo, con un comprobante de pago falso)?". Si la respuesta es sí, la puerta es la Fiscalía. Cita disponible: Código Penal, art. 246, en el texto oficial ya descargado. Falta agregar el ancla.
2. **Línea 123 de emergencia** en violencia: no está en ninguna fuente oficial descargada. Hace falta una página .gov.co que la publique.
3. **Cuota de alimentos definitiva** después de la provisional en el caso de violencia: la regla `ALIMENTOS_MENORES` lo cubre, pero `VIOLENCIA` gana por prioridad. Se podría agregar un paso o encadenar la segunda regla.
4. **Abogado en mínima cuantía:** el paso dice "salvo los casos en que la ley te deja actuar directamente", pero no tenemos la norma que dice cuáles son esos casos.
5. **Traspaso del vehículo** en ventas de carros o motos: no hay normas de tránsito descargadas.
6. **La letra no se valida:** el motor no revisa si la letra cumple los requisitos de título valor. Toma lo que dice la persona.
7. **Línea nacional de comisarías:** no existe en las fuentes. Por ley cada alcaldía debe tener la suya y el motor da el contacto de la alcaldía.
8. **Scripts de reportes de motor-reglas** (`comunes-10`, `dificiles-10`, `familia-8`, `evaluar-40`): todavía imprimen "¿Por qué?" y "Paso previo", que ya no existen desde la 2.0.0.
9. **Validación legal:** los textos de la ruta los redactó Claude a partir de las citas. Las citas están verificadas contra el texto oficial; la redacción no la ha revisado un abogado.
