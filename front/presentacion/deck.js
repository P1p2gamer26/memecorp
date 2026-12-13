// Presentación: navegación con teclado, escala a la ventana, notas del orador y enlace por diapositiva (#3).
(() => {
  const slides = [...document.querySelectorAll('.slide')];
  const marco = document.getElementById('marco');
  const contador = document.getElementById('contador');
  const notas = document.getElementById('notas');
  const textoNotas = document.getElementById('texto-notas');
  const bNotas = document.getElementById('b-notas');
  let i = 0;

  const desdeHash = () => {
    const n = parseInt(location.hash.slice(1), 10);
    return Number.isInteger(n) && n >= 1 && n <= slides.length ? n - 1 : 0;
  };

  function ir(n) {
    i = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach((s, k) => s.classList.toggle('activa', k === i));
    contador.textContent = `${i + 1} / ${slides.length}`;
    textoNotas.textContent = slides[i].querySelector('aside')?.textContent.trim() || '';
    if (location.hash !== `#${i + 1}`) history.replaceState(null, '', `#${i + 1}`);
  }

  function escalar() {
    const libreW = marco.parentElement.clientWidth - 40;
    const libreH = window.innerHeight - (document.fullscreenElement ? 20 : 61 + 64 + 40);
    const s = Math.min(libreW / 1280, Math.max(libreH, 200) / 720, 1.5);
    marco.style.setProperty('--s', s.toFixed(4));
  }

  document.getElementById('b-ant').addEventListener('click', () => ir(i - 1));
  document.getElementById('b-sig').addEventListener('click', () => ir(i + 1));
  bNotas.addEventListener('click', () => {
    const ver = bNotas.getAttribute('aria-pressed') !== 'true';
    bNotas.setAttribute('aria-pressed', String(ver));
    notas.hidden = !ver;
  });
  document.getElementById('b-pantalla').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.querySelector('.escenario').requestFullscreen?.();
  });

  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, textarea')) return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); ir(i + 1); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); ir(i - 1); }
    else if (e.key === 'Home') ir(0);
    else if (e.key === 'End') ir(slides.length - 1);
    else if (e.key.toLowerCase() === 'n') bNotas.click();
    else if (e.key.toLowerCase() === 'f') document.getElementById('b-pantalla').click();
  });

  // Deslizar en pantallas táctiles.
  let x0 = null;
  marco.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  marco.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) ir(i + (dx < 0 ? 1 : -1));
    x0 = null;
  });

  window.addEventListener('resize', escalar);
  document.addEventListener('fullscreenchange', escalar);
  window.addEventListener('hashchange', () => ir(desdeHash()));
  escalar();
  ir(desdeHash());
})();
