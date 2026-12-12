# Ficha de transparencia algorítmica

| | |
|---|---|
| Versión | 0.1, **borrador** del 12 de diciembre de 2026 |
| Elabora | Gerencia y Producto |
| Revisa | Calidad, Seguridad y Datos Personales |
| Aprueba | La entidad que adopte el sistema |
| Se actualiza | Cada año y con cada cambio de modelo, de tabla de rutas o de finalidad |

Sigue la [Directiva Conjunta 007 de 2025](https://www.procuraduria.gov.co/Documents/2025/Septiembre/DirectivaConjunta007.pdf) de la Procuraduría General de la Nación y la Defensoría del Pueblo. La directiva obliga a los sujetos del artículo 5 de la Ley 1712 de 2014. La publicaría la entidad que adopte el sistema; MemeCorp la deja preparada. El front muestra un resumen en la página «Cómo funciona».

## Información mínima (artículo 9)

| Literal | Dato | Contenido |
|---|---|---|
| a | Nombre | Hub Justicia. Dos sistemas: ¿A qué puerta toco? y Mis procesos al día. |
| b | Objetivo | Orientar a una persona hacia la autoridad competente. Reunir avisos de procesos judiciales para quien litiga. |
| c | Función institucional que apoya | Acceso a la justicia y orientación ciudadana (Ministerio de Justicia). Publicidad y consulta de actuaciones (Rama Judicial). |
| d | Estado | En desarrollo. **Fecha estimada de implementación: por definir con la entidad.** |
| e | Tratamiento de datos personales | Sí. El relato puede contener datos personales y sensibles aunque no se pidan. Ver [03-datos-personales.md](03-datos-personales.md). |
| f | Tipo de datos | Texto libre, respuestas a preguntas cortas, municipio. Para litigantes: metadatos de sus procesos. En el prototipo, todos los procesos son inventados. |
| g | Quién lo desarrolló | MemeCorp S.A., empresa ficticia creada para el GovTech Hackathon 2026. |
| h | Contacto para objeciones y plazo | **Por definir por la entidad.** Propuesta: formulario en la misma respuesta y revisión humana en 5 días hábiles; en casos de violencia, 1 día hábil. |
| i | Contacto para información | **Por definir por la entidad.** |

## Información ampliada (artículo 13)

Aplica porque el sistema apoya servicios para niñas, niños y personas en situación de vulnerabilidad: alimentos y violencia en la familia.

### Criterios de decisión

El sistema no decide sobre derechos. Sugiere una de diez rutas en este orden:

1. Busca señales de riesgo: ideas de suicidio, abuso de menores, armas, heridas, encierro.
2. Busca el tema: violencia, alimentos, arriendo, convivencia, deudas, robo de celular.
3. Si falta un dato, pregunta. Por ejemplo: «¿Está pasando ahora?».
4. Si no hay certeza, remite a una persona.

No pregunta ni usa estrato, sexo, origen étnico, nacionalidad, religión, orientación sexual ni situación migratoria.

### Explicación para la persona

Cada respuesta muestra la autoridad, el motivo, las señales que tuvo en cuenta, la norma con enlace y si conviene confirmar con alguien. Antes de empezar, avisa que responde un sistema automático y no una persona (artículo 15).

### Análisis de impacto y mitigación

En [02-analisis-impacto-algoritmico.md](02-analisis-impacto-algoritmico.md).

### Datos de entrenamiento

MemeCorp no entrena ni ajusta modelos. Usa una tabla de rutas escrita por personas y, cuando se conecte, un modelo abierto de terceros sin modificar. La documentación de entrenamiento es la que publique el proveedor. **Pendiente:** registrar aquí el modelo, la versión y la licencia que el equipo elija en [MODELOS.md](../../MODELOS.md).

### Desempeño

| Conjunto | Casos | Primera medición | Después de corregir |
|---|---|---|---|
| `puerta/set_casos.csv` | 50 | No se registró | 50 de 50 |
| `pruebas/casos_nuevos.csv` | 30 | No se registró | 30 de 30 |
| `pruebas/casos_dificiles.csv` | 20 | **5 de 20** | 19 de 20 |

Son resultados de las **reglas**, no del modelo, que aún no está conectado. Las reglas se escribieron conociendo los dos primeros conjuntos, así que esos números no predicen el uso real. La cifra más honesta es la primera medición con lenguaje coloquial: 25 %. Antes de publicar hay que medir con casos escritos por otras personas y con etiquetas validadas por un consultorio jurídico.

## Canal de objeciones (artículo 12)

1. La persona pulsa «Esta respuesta está mal» y elige el motivo.
2. La objeción llega a la entidad con la ruta sugerida. El relato solo se incluye si la persona lo decide.
3. Una persona la revisa, responde y, si hay error, corrige la tabla y agrega el caso a las pruebas.

**Estado:** la pantalla existe y guarda la objeción solo en el navegador. El envío está definido en el contrato (`/v1/objeciones`) y falta construirlo.

## Código fuente (artículos 17 y 18)

El código está en un repositorio público: https://github.com/P1p2gamer26/memecorp. **Pendiente:** el repositorio no tiene licencia. Sin licencia se puede ver, pero no reutilizar legalmente.
