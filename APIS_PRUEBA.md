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
