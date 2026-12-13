export const titulo = 'Cómo funciona';

// Espejo en lenguaje claro de docs/oficial/01-ficha-transparencia-algoritmica.md (Directiva Conjunta 007 de 2025, art. 9).
const F = [
  ['Nombre', 'Mi Justicia, centro de dudas, contacto y procesos. Dos servicios: ¿A qué puerta toco? y Mis procesos al día.'],
  ['Para qué sirve', 'El primero te dice a qué autoridad ir según lo que cuentas. El segundo reúne avisos de procesos para quien litiga.'],
  ['Qué decide', 'Nada. Sugiere una autoridad y explica por qué. Tú decides si vas, y la autoridad decide si recibe tu caso.'],
  ['En qué etapa está', 'En desarrollo. Es un prototipo de hackathon con datos inventados.'],
  ['Usa datos personales', 'No los pide. Antes de enviar tu texto a un modelo, borramos los teléfonos, correos, números de documento y direcciones que reconocemos. Lo que cuentas no se guarda.'],
  ['Qué tipo de datos usa', 'El texto que escribes, una tabla de rutas con normas públicas y directorios de entidades en datos.gov.co.'],
  ['Quién lo hizo', 'MemeCorp, empresa ficticia creada para el GovTech Hackathon 2026.'],
  ['Si una respuesta está mal', 'Usa el botón «Esta respuesta está mal», debajo del resultado. El canal y el plazo de respuesta los debe fijar la entidad que adopte el sistema.'],
];

export function montar(main) {
  main.innerHTML = `<div class="ancho ancho--lectura pagina">
    <h1 tabindex="-1">Cómo funciona</h1>
    <p class="entrada">Hablas con un sistema automático. Esto es lo que hace, lo que no hace y cómo avisar si se equivoca.</p>
    <dl class="ficha">${F.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <h2>Cómo llega a una respuesta</h2>
    <ol class="pasos">
      <li>Busca señales de peligro. Si las hay, te muestra primero la línea de emergencia.</li>
      <li>Compara lo que cuentas con una tabla de rutas. Si falta un dato, te hace una pregunta corta.</li>
      <li>Te muestra la autoridad, el motivo y la norma. Ese texto lo escribieron personas; el sistema solo elige cuál mostrar.</li>
      <li>Si no tiene certeza, te envía con una persona.</li>
    </ol>
    <h2>Qué tanto acierta</h2>
    <p>Las reglas automáticas aciertan los 50 casos con los que se construyeron, y por eso ese número prueba poco. Con 20 relatos nuevos en lenguaje coloquial, la primera vez acertaron 5. Se corrigieron, pero falta medirlas con casos de otras personas, medir el modelo y que un consultorio jurídico valide las etiquetas.</p>
    <h2 id="datos">Tratamiento de datos</h2>
    <p>No guardamos tu relato. En tu navegador quedan tus ajustes de letra y contraste, las revisiones que registres y lo que marques en Mis procesos.</p>
    <p><button type="button" class="btn btn--linea" id="borrar">Borrar lo guardado en este equipo</button> <span role="status" id="borrado"></span></p>
    <p>El dictado por voz lo hace tu navegador, que puede enviar el audio a su proveedor. Si prefieres evitarlo, escribe.</p>
    <h2 id="accesibilidad">Accesibilidad</h2>
    <p>Puedes usar todo el sitio con el teclado, agrandar la letra hasta 150 %, activar alto contraste, dictar en vez de escribir y escuchar la respuesta. La meta es el nivel AA de WCAG 2.1, que exige la Resolución 1519 de 2020. Falta la prueba con personas con discapacidad.</p>
  </div>`;
  main.querySelector('#borrar').onclick = () => {
    localStorage.clear();
    main.querySelector('#borrado').textContent = 'Listo. No queda nada guardado.';
  };
}
