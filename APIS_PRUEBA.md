# Prueba de APIs abiertas · 12 de diciembre de 2026

Probé acceso real a dos portales. Ambos respondieron sin token ni registro.

## 1. datos.gov.co (Socrata / SODA) · **funciona**

- **Búsqueda de conjuntos:** `https://api.us.socrata.com/api/catalog/v1?domains=datos.gov.co&q=<texto>&only=datasets`
- **Consulta de datos:** `https://www.datos.gov.co/resource/<id>.json` con SoQL (`$select`, `$where`, `$limit`).
- **Conjunto clave:** `7tuu-upb2`, "Caracterización de las comisarías de familia en el territorio nacional".
  - Campos útiles: departamento, municipio, `nombre_comisaria`, `direcci_n_comisara` (dirección), `telefono_de_contacto`, `horario_de_atenci_n`, latitud y longitud.
  - Total: **1.249 filas** nacionales. Bogotá: **39 filas** (algunas comisarías aparecen por localidad, otras no; hay que revisar).
  - Última actualización del conjunto: 9 de julio de 2026.
- **Ejemplo real (Bogotá):** Usaquén 1, Calle 159 No 7F-28, teléfono y horario (L-V, 7 a. m. a 11 p. m.). Usaquén 2, Chapinero, Santa Fe y San Cristóbal 1 aparecen también.

**Por verificar:** cuántas comisarías tiene Bogotá en realidad frente a las 39 filas (puede haber duplicados o localidades sin registro). Los teléfonos y horarios son de la caracterización, no de la entidad en vivo; conviene confirmarlos antes de publicarlos.

**Importante:** este conjunto también sirve para la pregunta "¿a dónde voy?" en otras ciudades, no solo en Bogotá.

## 2. Datos Abiertos Bogotá (CKAN) · **funciona, pero sin contacto**

- **Búsqueda:** `https://datosabiertos.bogota.gov.co/api/3/action/package_search?q=<texto>&rows=<n>`
- **Detalle:** `https://datosabiertos.bogota.gov.co/api/3/action/package_show?id=<nombre-del-conjunto>`
- **Conjunto encontrado:** "Acceso a la Justicia - Comisarías de Familia. Bogotá D.C." (licencia CC BY-SA 4.0, actualizado en noviembre de 2026).
  - **No trae teléfono ni horario.** Solo geometría: GeoPackage, GeoJSON, SHP, KMZ, DWG, y servicios WMS, WFS y Esri REST.
  - Sirve para mapear la ubicación de las comisarías, no como directorio de contacto.

## 3. Normas colombianas · **sin API**

No probé una API. Según la búsqueda previa, el Gestor Normativo de Función Pública es una herramienta web con normas en páginas y PDF. Para citar normas hay que usar scraping controlado o la fuente oficial de cada norma.

## Qué sigue

1. Confirmar la cobertura de Bogotá en el conjunto 7tuu-upb2 frente a la lista oficial de comisarías y casas de justicia.
2. Usar 7tuu-upb2 como directorio de comisarías (dirección, teléfono, horario) y el conjunto de Bogotá para el mapa.
3. Armar un script que consulte 7tuu-upb2 y guarde una copia con fecha, para que el demo no dependa del portal en vivo.
4. Para inspecciones de policía y centros de conciliación, buscar conjuntos equivalentes con la misma consulta de búsqueda.

## 4. Búsqueda de otros directorios (inspecciones, conciliación, casas de justicia)

| Puerta | Conjunto | Qué trae | Veredicto |
|---|---|---|---|
| Centros de conciliación | datos.gov.co 7p9a-zd9k (directorio nacional) | Nombre, ciudad, dirección, teléfono, correo, clase de centro | **Útil**: directorio con contacto. Incluye Bogotá. |
| Casas de justicia | datos.gov.co bmcc-69wd (directorio nacional) | Municipio, dirección, teléfono, correos institucionales, horario de atención | **Útil**: directorio con contacto y horario. |
| Inspección de policía (Bogotá) | Datos Abiertos Bogotá inspeccion-de-policia-sdg-bogota-d-c (actualizado en enero de 2026) | Solo geometría (GeoJSON, SHP, GPKG) y servicios Esri REST, WMS y WFS | **Solo mapa**. Sin teléfono ni horario. |
| Inspección de policía nacional | Búsqueda en datos.gov.co | Solo aparecen conjuntos de Barranquilla y de servicios atendidos | **Sin directorio nacional**. |
| Casa de Justicia (casos) | datos.gov.co fac9-t9r4 | Registros de solicitudes con datos demográficos por caso (sexo, estrato, ocupación) | **No usar**: no es un directorio y tiene datos sensibles por caso. |
| Conciliadores en equidad | datos.gov.co hjfm-ynaz | Cantidad de conciliadores por municipio | **Solo estadística**. Sin contacto. |

**Lección:** no todos los conjuntos llamados "inspección" o "casas de justicia" sirven como directorio. Hay que mirar los campos antes de usarlos.

**Resumen de cobertura para la tabla de rutas:**
- Comisarías de familia: directorio con contacto y horario (7tuu-upb2).
- Centros de conciliación: directorio con contacto (7p9a-zd9k).
- Casas de justicia: directorio con contacto y horario (bmcc-69wd).
- Inspecciones de policía: solo mapa en Bogotá; hay que buscar el directorio de forma distinta (portal de la Secretaría de Gobierno o de la Alcaldía).
- Jueces y despachos: directorio de la Rama Judicial, que ya se revisó y no sirve para comisarías.

## 5. Inspecciones de policía y estaciones en Bogotá · **hay directorio por otro lado**

El conjunto de Datos Abiertos Bogotá solo trae geometría, pero cada conjunto también tiene un **servicio de mapa (Esri REST)** con los atributos completos. Ahí están los datos de contacto.

**Inspecciones de policía (Bogotá):**
- Servicio: `https://mapas.gobiernobogota.gov.co/waserver/rest/services/inspeccionpolicia/MapServer/0/query` (capa 0).
- Consulta: `?where=1=1&outFields=*&returnGeometry=false&f=json`.
- Campos útiles: localidad, tipo, nombre de la inspección, dirección, teléfono y horario.
- **209 registros, todos con dirección y horario. Ninguno con teléfono.** Para contactar a una inspección sin teléfono hay que usar la dirección o el canal de la Alcaldía.
- **Cuidado:** el campo del nombre del inspector es un dato personal de un servidor público. No se publica en el demo ni en el repo.

**Estaciones de policía (Bogotá):**
- Servicio: `https://oaiee.scj.gov.co/agc/rest/services/Tematicos_NR/EquipamientoPMSDSCJ/MapServer/23/query`.
- **21 estaciones** con dirección, coordenadas, horario (24 horas en los casos revisados), teléfono, correo electrónico y función.
- Ejemplos: Estación de Policía Antonio Nariño (horario 24 h, teléfono y correo), Barrios Unidos y Bosa.
- **Sirve para la ruta de hurto:** "ir a la estación más cercana" con teléfono y dirección.

**Cuadrantes de policía (nacional, datos.gov.co `jwvi-unqh`):** tienen número celular del cuadrante. En Bogotá la consulta por ciudad no devolvió filas; hay que revisar cómo está escrito el nombre de la ciudad en ese conjunto antes de descartarlo.

## Qué queda para la tabla de rutas

- Comisarías de familia: directorio con teléfono y horario (7tuu-upb2).
- Centros de conciliación: directorio con teléfono (7p9a-zd9k).
- Casas de justicia: directorio con teléfono y horario (bmcc-69wd).
- Inspecciones de policía en Bogotá: dirección y horario (mapa de la Secretaría de Seguridad, sin teléfono).
- Estaciones de policía en Bogotá: teléfono, correo y horario (mapa de la Secretaría de Seguridad).
