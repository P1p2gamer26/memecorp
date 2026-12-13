import { $$, e } from '../util.js';
import { PERFILES, sesion } from '../servicio.js';

export const titulo = 'Entrar';
export function montar(main) {
  main.innerHTML = `<div class="ancho ancho--lectura pagina">
    <h1 tabindex="-1">Elige con qué cuenta de prueba entrar</h1>
    <p class="entrada">En producción entrarías con Autenticación Digital, la cuenta de tu Carpeta Ciudadana, y escribirías la contraseña en ese servicio, nunca aquí. Este prototipo no pide cédula ni contraseña.</p>
    <ul class="perfiles">${Object.values(PERFILES).map((p) => `<li><button type="button" data-perfil="${p.id}"><strong>${e(p.nombre)}</strong><span>${e(p.rol)}</span></button>${p.tipo === 'abogado' ? `<button type="button" class="btn btn--linea" data-cuentas="${p.id}">Configurar cuentas<span class="sr"> de ${e(p.nombre)}</span></button>` : ''}</li>`).join('')}</ul>
    <p>Para saber a qué puerta tocar no necesitas cuenta. <a href="#/puerta">Cuéntanos tu problema</a>.</p></div>`;
  $$('[data-perfil]', main).forEach((b) => b.addEventListener('click', () => {
    sesion.entrar(b.dataset.perfil);
    location.hash = sesion.actual.tipo === 'abogado' ? '#/procesos' : '#/puerta';
  }));
  $$('[data-cuentas]', main).forEach((b) => b.addEventListener('click', () => { sesion.entrar(b.dataset.cuentas); location.hash = '#/cuentas'; }));
}
