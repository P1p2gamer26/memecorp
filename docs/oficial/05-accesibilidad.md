# Declaración de accesibilidad

| | |
|---|---|
| Versión | 0.1, **borrador** del 12 de diciembre de 2026 |
| Elabora | Calidad, Seguridad y Datos Personales |
| Aprueba | Gerencia y Producto |
| Meta | WCAG 2.1 nivel AA, como exige el Anexo 1 de la Resolución 1519 de 2020 de MinTIC |

**Conclusión: conformidad parcial, sin auditoría externa.** No se puede declarar cumplimiento AA hasta completar las pruebas manuales.

## Lo que se comprobó el 12 de diciembre de 2026

| Prueba | Resultado |
|---|---|
| Contraste de texto sobre fondo sólido, en 11 pantallas y 2 modos | Sin fallas. No cubre texto sobre el degradado de la portada |
| Nombre accesible en botones, enlaces y campos | Sin fallas |
| Un solo título principal por pantalla | Cumple |
| Ancho de 375 px | Sin desborde horizontal en 9 pantallas |
| Letra al 150 % en 375 px | Sin desborde horizontal en 7 pantallas |
| Cerrar un diálogo con Escape y foco al abrirlo | Cumple en «Pedir acceso de nuevo» |

## Lo que se comprobó el 13 de diciembre de 2026 (V2, cambio de usabilidad)

Navegador del equipo, con el servidor de la V2 y la persistencia en memoria. No hubo lector de pantalla.

| Prueba | Resultado |
|---|---|
| Ancho de 375 px en la conversación, la respuesta y «Consultar mi caso» | Sin desborde horizontal |
| Letra al 150 % con alto contraste en la respuesta | Sin desborde horizontal |
| Desplegable «Transparencia y equipo» | Abre con clic o teclado y se cierra con Escape, devolviendo el foco |
| Foco tras la respuesta | Va al nombre de la autoridad; con riesgo, la página muestra primero «Primero, tu seguridad» |
| Error en el contacto | Mensaje que dice cómo corregirlo, ligado al campo (`aria-describedby`, `aria-invalid`) |
| Vista de impresión | **Pendiente de comprobar en papel o PDF**: solo se revisó el CSS |

## Lo que se comprobó el 13 de diciembre de 2026 (V2, sello de la norma y tipografía)

Vista previa del equipo con la persistencia en memoria y el extractor por palabras clave. No hubo lector de pantalla.

| Prueba | Resultado |
|---|---|
| Tamaño de letra calculado en la respuesta, con riesgo | Todo el texto mide 14 px o más. La única excepción es el ✓ del sello (12 px), que es decorativo: va con `aria-hidden` y el sello dice «cita verificada» como texto para lectores de pantalla |
| Pesos de letra en uso | Solo 400, 600, 800 y 900 |
| Sello de la norma | Es un `<summary>`: abre con Enter o Espacio. El estado verificado va dicho con texto, no solo con color |
| «Por qué esta respuesta» | Abre el desplegable y lleva el foco a su título |
| Ancho de 375 px con alto contraste | Sin desborde horizontal |
| Personaje de la puerta (avatar y bienvenida) | Decorativo: `alt=""` o fondo por CSS, así que el lector de pantalla solo oye «Sistema:». El balanceo de espera se apaga con `prefers-reduced-motion`. No sale al imprimir |
| Alerta de seguridad | Fondo suave con franja y título rojos. El texto queda en tinta sobre `--rojo-f`. **Contraste no medido con herramienta**: pendiente |

## Lo que ofrece

- Uso con teclado, foco visible y enlace para saltar al contenido.
- Letra ajustable, alto contraste y tema oscuro, que se conservan entre visitas. El tema oscuro aplica en las páginas de trabajo (no en la portada, que ya es oscura); todos sus textos tienen un contraste de al menos 7:1 y el texto es gris claro, no blanco puro, para cansar menos la vista en jornadas largas.
- Dictado por voz y lectura en voz alta, si el navegador los permite.
- Estados con texto, no solo con color.
- Sin animaciones cuando el sistema pide reducir movimiento.
- Frases cortas y en segunda persona.
- La espera marca la conversación como ocupada (`aria-busy`) y cambia el aviso si tarda más de 6 s.
- Cada pregunta dice cuántas van y el máximo.
- La hoja de ruta se puede imprimir o copiar como texto.

## Lo que falta

- [ ] Recorrido completo solo con teclado.
- [ ] Escuchar el sello de la norma con NVDA y TalkBack: confirmar que se anuncia «Ley …, art. …, cita verificada. Ver la cita».
- [ ] Vista de impresión del sello (las fichas salen abiertas): revisada solo en el CSS.
- [ ] NVDA y TalkBack en los dos servicios.
- [ ] Contraste del texto sobre el degradado.
- [ ] Prueba con personas con discapacidad visual, motora y cognitiva.
- [ ] Prueba de comprensión con personas de baja alfabetización.
- [ ] Alternativa en lengua de señas colombiana para los pasos principales.
- [ ] Mapa del sitio y barra de accesibilidad con los elementos exactos que pida la entidad.

## Reportar una barrera

La entidad debe publicar un canal con correo y teléfono, y responder en un plazo conocido. **Por definir.**
