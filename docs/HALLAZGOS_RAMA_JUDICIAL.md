# Hallazgos de la mentoría con la Rama Judicial · «Mis procesos al día»

12 de diciembre de 2026. Fuentes: video de 5:40 grabado en la mentoría, enlaces compartidos en el chat del equipo y consulta de un proceso civil real en las fuentes públicas.

Este repositorio es público. Por eso aquí no aparecen el radicado, las partes, la placa ni el enlace al expediente.

**Límite de este documento:** el audio del video no está transcrito. Lo que sigue sale de las pantallas que se ven en el video (0:00 a 3:32) y de las pruebas hechas en las plataformas. Entre 3:32 y 5:40 la cámara solo muestra una libreta: lo que se dijo ahí falta por recoger.

## 1. Lo que hace hoy la persona, según el video

| Minuto | Pantalla | Qué hace |
|---|---|---|
| 0:00 a 0:40 | Publicaciones Procesales | Filtra por departamento, entidad y especialidad. Sin despacho ni fecha salen demasiados resultados. |
| 0:44 a 1:02 | CPNU, pestaña «Actuaciones» | Busca la fila «Fijación estado» y toma su fecha. |
| 1:08 | Hoja de cálculo propia | Lleva ahí su lista de procesos. |
| 1:14 a 1:44 | Publicaciones Procesales | Llena municipio, entidad, especialidad, despacho y fechas, usando la fecha que vio en la CPNU. |
| 1:50 a 2:02 | Resultado | Encuentra el estado de ese día y abre «Ver detalle». |
| 2:08 a 3:08 | Detalle y PDF del estado | Busca su proceso en la tabla del PDF. |
| 3:08 a 3:32 | Lista de archivos | Busca el PDF que corresponde a su radicado y abre el auto. |

**La necesidad de fondo:** la CPNU avisa que hubo un auto, pero para leerlo hay que ir a otra plataforma y buscarlo a mano con la fecha y el despacho. Con 200 procesos por persona, ese cruce es el trabajo que se debe quitar.

## 2. Cruce comprobado con un proceso real

| Paso | Resultado |
|---|---|
| CPNU (a través de Croma) | Auto del 5 de noviembre, anotación «Admite llamamiento», y fijación en estado del 6 de noviembre. |
| Publicaciones, con ese despacho y esas fechas | «Notificación por Estado No. 168 de 06 de noviembre de 2026». |
| Detalle de la publicación | Contiene un PDF con el año y número del proceso y el nombre «AutoAdmiteLlamamiento…». |

El cruce se puede automatizar sin iniciar sesión. Es una sola prueba, con un solo despacho: falta repetirla con más.

### Cómo se arma

1. El radicado trae el despacho: sus primeros 12 dígitos son el código, y los 2 primeros son el departamento.
2. La búsqueda de Publicaciones acepta los filtros en la dirección (GET): `action=busqueda`, `idDepto`, `idEntidad`, `idEspecialidad`, `idDespacho`, `fechaInicio`, `fechaFin`. Cada uno lleva el prefijo del portlet.
3. Con la fecha de «Fijación estado» de la CPNU se pide solo ese despacho y ese día.
4. En el detalle se busca el archivo del proceso.

### Cuidados

- **Los nombres de archivo no son uniformes.** El despacho del video usa los 23 dígitos. El de la prueba usa iniciales, año y número (`XXX 2026-00000 AutoRequiere.pdf`). Hay que probar ambas formas.
- **Una misma publicación puede salir dos veces** el mismo día, con identificadores distintos. Hay que quitar repetidos.
- **Si no se encuentra el archivo,** se enlaza el estado y se dice «no encontramos el auto de este proceso». No se adivina.
- **El PDF no se guarda.** Solo se muestra el enlace oficial.

## 3. La fecha que importa es la de registro

En las últimas 40 actuaciones del proceso de prueba:

- 14 son memoriales. Aparecieron en la CPNU entre 1 y 8 días calendario después de su fecha (mediana: 5,5 días).
- 13 autos y 13 fijaciones en estado son en realidad 13 hechos, contados dos veces.

Consecuencias para el producto:

- **«Qué cambió» se calcula con la fecha de registro,** no con la de actuación. Si se usa la de actuación, un memorial registrado ocho días tarde nunca aparece como nuevo.
- **El auto y su estado se muestran como una sola novedad.** Así, 40 filas pasan a ser 27.

## 4. Estado de cada plataforma el 12 de diciembre, en la tarde

| Fuente | Prueba | Implicación |
|---|---|---|
| CPNU | La consulta directa dio error 503 y luego no respondió en 40 segundos. Croma sí devolvió los datos. | El hub debe guardar la última consulta y mostrar su hora. Nunca debe decir «sin novedades» cuando la fuente no respondió. |
| Publicaciones Procesales | Responde. Búsqueda y detalle funcionan sin sesión. Es HTML, no un servicio de datos. | Lector propio, con pruebas que avisen si cambia la página. |
| SGDE | La página principal rechaza consultas automáticas (403). El enlace del expediente no se abrió. | Solo estado del enlace, como pide el reto. Hay que acordar con la Rama cómo comprobarlo. |
| SAMAI | El enlace del chat es un formulario para pedir acceso a expedientes. Primero exige aceptar el tratamiento de datos. | El hub lleva a la persona al formulario. No lo llena ni lo envía por ella. |

### El enlace del SGDE funciona como una llave

El enlace lleva dentro el radicado y un identificador, y no incluye fecha de vencimiento legible. El servidor puede tener una, pero no se ve desde afuera. Reglas para el hub:

- Guardarlo cifrado, no mostrarlo completo y no escribirlo en registros.
- No ponerlo en el repositorio, en el video ni en el chat del equipo.
- No mostrar una fecha de vencimiento inventada. Si se desconoce, decir «sin fecha de vencimiento conocida» y mostrar cuándo abrió por última vez.

## 5. La hoja de cálculo muestra qué datos faltan

La hoja tiene despacho, radicado, demandante, demandado y una nota propia en rojo: a quién representa y la placa del vehículo. La CPNU no reemplaza esa nota. En el proceso de prueba, una de las empresas que la persona representa no aparece entre los sujetos procesales.

El hub necesita:

- Importar la hoja de cálculo como primer paso.
- Un campo «A quién represento» y una nota privada por proceso. Nunca se llenan solos a partir de la CPNU.
- Búsqueda por esa nota, porque así reconoce la persona sus casos.

## 6. Cambios propuestos en el prototipo

| Prioridad | Cambio | Dónde |
|---|---|---|
| 1 | Novedad con auto, estado y enlace al PDF en una sola tarjeta | `front/js/vistas/procesos.js` |
| 1 | Varias fuentes por proceso. Hoy cada uno tiene una sola, y el caso real está en CPNU, Publicaciones y SGDE a la vez | datos sintéticos del front y contrato |
| 1 | Fecha de actuación y fecha de registro por separado | datos sintéticos del front y contrato |
| 2 | Enlace directo a la búsqueda del despacho y el día, en vez de la portada | `FUENTES` en los datos del front |
| 2 | «A quién represento», nota privada e importación de la hoja | `front/js/vistas/procesos.js` |
| 2 | Estado «la fuente no respondió, última consulta a las…» | conectores |
| 3 | Acceso sin fecha de vencimiento conocida | vista de expedientes |

## 7. Preguntas para la Rama Judicial

1. ¿El enlace del SGDE vence? ¿Cuándo, y cómo se entera la persona?
2. ¿Se puede comprobar si un enlace sigue activo sin abrir el expediente?
3. ¿Hay una regla para nombrar los PDF del estado, o cada despacho decide?
4. ¿Hay despachos que publican en otro sitio o que no registran la fijación en la CPNU?
5. ¿Qué frecuencia de consulta aceptan la CPNU y Publicaciones para unos 400 procesos al día?
6. ¿Qué debe ir primero en «requiere atención»: autos que requieren, audiencias, traslados o accesos vencidos?
7. ¿Qué le falta a la hoja de cálculo para dejar de usarla?
