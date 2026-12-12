# Cargos, responsabilidades y equipos

| | |
|---|---|
| Versión | 0.1, **borrador** del 12 de diciembre de 2026 |
| Empresa | MemeCorp S.A., ficticia. 4 personas, 4 computadores |

Los cargos parten del reparto de [PLAN_PUERTA.md](../../PLAN_PUERTA.md). **El equipo debe poner el nombre de cada persona**; aquí no se asignó a nadie.

## Cargos

| Cargo | En el hackathon | Responde por |
|---|---|---|
| **Gerencia y Producto** | Producto y contenido | Representación de la empresa, relación con la entidad, tabla de rutas, lenguaje claro, aprobación de salidas |
| **Ingeniería de IA** | Dev 1 | Agente orientador, instrucciones del modelo, análisis de impacto algorítmico |
| **Calidad, Seguridad y Datos Personales** | Dev 2 | Filtro de confianza, umbral, pruebas, front, accesibilidad, protección de datos |
| **Datos e Infraestructura** | Dev 3 | Conectores, datos abiertos, despliegue, X-Road, respaldo e inventario |

Apoyo externo necesario: **un abogado o consultorio jurídico** que valide la tabla de rutas. Ninguno de los cuatro cargos lo reemplaza.

## Quién hace qué

H: hace. A: aprueba, solo una persona. C: se le consulta. I: se le informa.

| Documento o actividad | Gerencia y Producto | IA | Calidad y Datos Personales | Datos e Infraestructura | Abogado externo |
|---|---|---|---|---|---|
| Ficha de transparencia | H | C | A | C | C |
| Análisis de impacto algorítmico | A | H | C | C | C |
| Privacidad y aviso de datos | A | C | H | C | C |
| Tabla de rutas y normas | H | C | I | I | A |
| Umbral de confianza | I | C | H y A | I | |
| Cambio de modelo o de instrucciones | I | H | A | C | |
| Contrato de API y X-Road | I | C | C | H y A | |
| Declaración de accesibilidad | A | I | H | I | |
| Matriz normativa | H | C | C | C | A |
| Salida a producción | A | C | C | H | |
| Detener el sistema | H | H | H | H | |
| Reactivar el sistema | A | C | C | H | |
| Responder objeciones | A | C | H | I | C |

**Separación de funciones.** Con cuatro personas no hay independencia completa. Regla mínima: quien construye no aprueba lo suyo. Se marcan dos excepciones, el umbral y el contrato de API, que requieren revisión de otra persona en el pull request. El cargo de Calidad también construye el front, así que la revisión del front la hace Ingeniería de IA.

## Computadores

| Equipo | Cargo | Uso | Datos permitidos |
|---|---|---|---|
| MC-01 | Gerencia y Producto | Documentos, tabla de rutas, video | Públicos y documentos de la empresa |
| MC-02 | Ingeniería de IA | Modelo, instrucciones, evaluación | Casos inventados |
| MC-03 | Calidad y Datos Personales | Pruebas, front, objeciones | Casos inventados; objeciones sin relato |
| MC-04 | Datos e Infraestructura | Conectores, despliegue | Datos abiertos; claves del despliegue en el gestor de secretos |

Cada persona completa y firma la lista de su equipo:

- [ ] Marca, modelo y serial registrados
- [ ] Disco cifrado
- [ ] Bloqueo automático a los 5 minutos
- [ ] Sistema y navegador actualizados
- [ ] Usuario propio, sin compartir
- [ ] Doble factor en GitHub, correo y proveedor del modelo
- [ ] Claves en un gestor, nunca en el repositorio ni en el chat
- [ ] Sin relatos reales, radicados reales ni cédulas en el equipo
- [ ] Respaldo en el repositorio al terminar el día

Si se pierde un equipo: avisar a Gerencia y a Calidad en la primera hora, revocar sus sesiones y claves, y registrar el incidente.

## Tipo de sociedad

Una sociedad anónima necesita al menos cinco accionistas (artículo 374 del Código de Comercio). Con cuatro socios no se podría constituir como S.A. Tener cuatro empleados sí es posible, porque empleado y accionista son cosas distintas. Si los socios son los cuatro, una S.A.S. es la figura más sencilla. **Confirmar con un abogado.**
