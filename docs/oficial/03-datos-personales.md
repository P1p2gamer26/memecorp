# Estudio de impacto de privacidad y aviso de tratamiento

| | |
|---|---|
| Versión | 0.1, **borrador** del 12 de diciembre de 2026 |
| Elabora | Calidad, Seguridad y Datos Personales |
| Revisa | Datos e Infraestructura |
| Aprueba | Gerencia y Producto, y la entidad |
| Base | Ley 1581 de 2012; Circular Externa 002 de 2024 de la SIC, num. IV; Acuerdo PCSJA24-12243 de 2024 |

## 1. Quién responde

| Papel | ¿A qué puerta toco? | Mis procesos al día |
|---|---|---|
| Responsable del tratamiento | Entidad que lo adopte (MinJusticia, en la propuesta) | Entidad que lo adopte (Rama Judicial, en la propuesta) |
| Encargado | MemeCorp | MemeCorp |
| Posible subencargado | Proveedor del modelo | Ninguno previsto |

Hace falta un contrato de transmisión de datos entre responsable y encargado. Si el modelo se sirve fuera del país, también hay que revisar las reglas de transferencia y transmisión internacional.

## 2. Qué datos se tratan

| Dato | Para qué | Dónde queda | Cuánto tiempo |
|---|---|---|---|
| Relato | Encontrar la autoridad | En memoria, mientras se responde | No se guarda |
| Respuestas cortas | Precisar la autoridad | En memoria | No se guarda |
| Municipio | Buscar sedes | Se consulta a datos.gov.co o al mapa de Bogotá, sin el relato | No lo guardamos |
| Voz, si la persona dicta | Convertirla en texto | La procesa el navegador, que puede usar a su proveedor | Según el navegador |
| Ajustes de letra y contraste | Accesibilidad | En el navegador | Hasta que la persona los borre |
| Metadatos de procesos | Avisar cambios | Back, cifrado. **Falta construirlo** | Mientras la fuente esté vinculada, y 30 días más (propuesta) |
| Gestiones registradas (fecha, tipo, minutos, radicado, despacho y una descripción opcional) | Informe mensual del abogado o funcionario | Solo en el navegador (localStorage). El Excel lo descarga la persona | Hasta que la persona las quite o borre los datos del navegador |
| Configuración de cuentas y consultas (correo de usuario, permisos, pasos del agente, radicados elegidos) | Personalizar qué se consulta | Solo en el navegador. En el prototipo es una simulación | Hasta que la persona la cambie o borre los datos del navegador |
| Contraseñas de otras plataformas | No se usan | No se piden. La vinculación de cuentas es una simulación sin campo de contraseña | No aplica |

**Datos sensibles.** Un relato de violencia puede revelar salud, vida sexual u otros datos sensibles. Nadie está obligado a entregarlos y la pantalla debe decirlo.

**Niñas y niños.** Pueden aparecer en casos de alimentos o abuso. No se pide ningún dato que los identifique y prevalece su interés superior.

**Público no es lo mismo que de libre uso.** Que un dato se pueda consultar en una página judicial no lo vuelve dato público (Circular 002, num. IX). Por eso el hub solo muestra a cada abogado sus procesos y no permite buscar por nombre.

## 3. Riesgos y medidas

| Riesgo | Medida | Pendiente |
|---|---|---|
| El relato llega al proveedor del modelo con datos que identifican | Borrado de correos, números y direcciones en el navegador | Detectar nombres propios |
| El proveedor guarda o entrena con los relatos | Elegir un modelo propio, o un proveedor que lo prohíba por contrato | Decidir el proveedor. Varios planes gratuitos no dan esa garantía: hay que leer sus términos |
| El relato queda en registros técnicos | El contrato prohíbe registrarlo y los errores no lo incluyen | Verificarlo en el back |
| Acceso al correo del abogado | Permiso de solo lectura, revocable y limitado a remitentes judiciales | Construirlo. El prototipo usa correos inventados |
| Robo de un computador del equipo | Disco cifrado y sin datos reales en equipos | Verificar los cuatro equipos |
| Procesos reservados | Descartarlos antes de guardar | Probar con las fuentes reales |

Si el riesgo no se puede prever con certeza, la Circular 002 pide abstenerse. Aplicado aquí: **no se conecta un proveedor cuyos términos de uso de datos no se hayan leído.**

## 4. Derechos de las personas

Conocer, actualizar, rectificar y suprimir sus datos, pedir prueba de la autorización y revocarla. La ley fija 10 días hábiles para responder consultas y 15 para reclamos (arts. 14 y 15). Después de agotar ese trámite, la persona puede acudir a la SIC.

Como el relato no se guarda, no habrá nada que buscar por esa vía. Hay que explicarlo así a quien pregunte.

## 5. Aviso para publicar

> **Cómo cuidamos tus datos**
>
> [ENTIDAD] es responsable del tratamiento de tus datos. Usamos lo que escribes solo para sugerirte una autoridad y no lo guardamos.
>
> No escribas nombres, cédulas ni direcciones. Si cuentas algo sobre tu salud, tu vida íntima o una situación de violencia, son datos sensibles: no estás en la obligación de darlos.
>
> Antes de enviar tu texto a un modelo de inteligencia artificial, borramos los teléfonos, correos, números de documento y direcciones que reconocemos. [PROVEEDOR] lo procesa en [PAÍS] y no puede guardarlo ni usarlo para entrenar.
>
> Puedes conocer, corregir o borrar tus datos, y retirar tu permiso, en [CANAL]. La política completa está en [ENLACE].

No publicar con espacios entre corchetes ni antes de confirmar que cada frase es cierta.

## 6. Pendientes

- [ ] Autorización expresa para datos sensibles antes de enviar el primer relato a un modelo.
- [ ] Contrato de transmisión con la entidad y con el proveedor.
- [ ] Revisar si hay obligación de inscribir bases en el Registro Nacional de Bases de Datos.
- [ ] Procedimiento de incidentes, con reporte a la SIC.
