// Fondo de la portada: fachada frontal del Palacio de Justicia en caracteres ASCII.
// Solo decora: es aria-hidden, no recibe clics y se detiene si la portada no se ve
// o si la persona pidió reducir el movimiento.

const LEMA = 'COLOMBIANOS LAS ARMAS OS HAN DADO LA INDEPENDENCIA. LAS LEYES OS DARAN LA LIBERTAD';
const LEMA_CORTO = 'LAS LEYES OS DARAN LA LIBERTAD';
const RAMPA = ' .,:-=+';
const COLOR = { muro: '#9DB5F5', pilar: '#E4ECFF', sombra: '#2E4C9E', escalon: '#8EA8EE', cornisa: '#E4ECFF', lema: '#FFC800', ventana: '#24418F', asta: '#E4ECFF', estrella: '#DCE5FA', plaza: '#4F6DBE' };
const BANDERA = ['#FFC800', '#FFC800', '#2F6BFF', '#FF4D5F'];
const FUENTE = '700 13px ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace';

// Ruido fijo: la textura no cambia entre cuadros.
const ruido = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

function plano(C, R) {
  const celdas = [], ventanas = [], estrellas = [], banderas = [];
  const poner = (x, y, ch, tipo) => { if (x >= 0 && x < C && y >= 0 && y < R && ch !== ' ') celdas.push({ x, y, ch, tipo }); };

  // Más angosto que la pantalla, para que se vea la silueta contra el cielo.
  const W = Math.max(30, Math.min(C - 4, 170, Math.round(C * (C > 90 ? 0.74 : 0.94))) | 1);
  const x0 = Math.floor((C - W) / 2), x1 = x0 + W - 1, cx = Math.floor(C / 2);
  const base = R - 1;
  const H = Math.max(14, Math.round(R * 0.66));

  // Plaza: línea de piso a todo lo ancho.
  for (let x = 0; x < C; x++) poner(x, base, ruido(x, base) < 0.5 ? '_' : '.', 'plaza');
  const techo = base - 3 - H;

  // Escalinata: tres escalones que se abren hacia abajo.
  for (let i = 0; i < 3; i++) for (let x = x0 - 3 + i; x <= x1 + 3 - i; x++) poner(x, base - i, i === 0 ? '=' : '-', 'escalon');

  const porticoAlto = Math.max(5, Math.round(H * 0.34));
  const porticoArriba = base - 3 - porticoAlto + 1;
  const franja = porticoArriba - 3;
  const cuerpoAbajo = franja - 1;

  // Cornisa y remate.
  for (let x = x0; x <= x1; x++) { poner(x, techo, '=', 'cornisa'); poner(x, techo + 1, '-', 'cornisa'); }

  // Cuerpo superior: muro con textura y una retícula de ventanas angostas.
  for (let y = techo + 2; y <= cuerpoAbajo; y++) {
    for (let x = x0; x <= x1; x++) {
      const borde = x === x0 || x === x1;
      const fx = (x - x0 - 3) % 4, fy = (y - techo - 3) % 4;
      const esVentana = !borde && x > x0 + 2 && x < x1 - 2 && fx >= 0 && fx < 2 && fy >= 0 && fy < 3 && y < cuerpoAbajo - 1;
      if (esVentana) { poner(x, y, ':', 'ventana'); if (fx === 0 && fy === 0) ventanas.push({ x, y, luz: 0, meta: 0 }); continue; }
      const luz = 0.45 + 0.4 * ruido(x, y) + 0.15 * (1 - (y - techo) / H);
      poner(x, y, borde ? '|' : RAMPA[Math.min(RAMPA.length - 1, Math.floor(luz * RAMPA.length))], borde ? 'pilar' : 'muro');
    }
  }

  // Franja con el lema de la fachada.
  const lema = W - 6 >= LEMA.length ? LEMA : W - 6 >= LEMA_CORTO.length ? LEMA_CORTO : '';
  for (let x = x0; x <= x1; x++) { poner(x, franja, '-', 'cornisa'); poner(x, franja + 2, '-', 'cornisa'); }
  const lx = cx - Math.floor(lema.length / 2);
  for (let i = 0; i < lema.length; i++) poner(lx + i, franja + 1, lema[i], 'lema');
  poner(x0, franja + 1, '|', 'pilar'); poner(x1, franja + 1, '|', 'pilar');

  // Pórtico: columnas cuadradas y sombra entre ellas.
  for (let y = porticoArriba; y <= base - 3; y++) {
    for (let x = x0; x <= x1; x++) {
      const k = (x - x0) % 7;
      if (k < 3 || x === x1) poner(x, y, y === porticoArriba ? '#' : k === 1 ? ':' : '|', 'pilar');
      else if (ruido(x, y) < 0.22) poner(x, y, '.', 'sombra');
    }
  }

  // Astas con banderas sobre la cornisa.
  for (const dx of [-10, 0, 10]) {
    const ax = cx + dx;
    if (ax - 1 < x0 || ax + 8 > x1) continue;
    for (let y = techo - 6; y < techo; y++) poner(ax, y, '|', 'asta');
    banderas.push({ x: ax + 1, y: techo - 6, fase: dx * 0.3 });
  }

  // Cielo: estrellas dispersas sobre el edificio.
  for (let y = 0; y < techo - 1; y++) for (let x = 0; x < C; x++) if (ruido(x + 911, y + 37) < 0.012) estrellas.push({ x, y, fase: ruido(x, y) * 6.28 });

  return { celdas, ventanas, estrellas, banderas, x0, x1, techo, base };
}

export function palacio(lienzo) {
  const ctx = lienzo.getContext('2d');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  let p, cw = 7.2, ch = 14, capaBase, capaLuz, visible = true, cuadro = 0, previo = 0;

  const capa = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function preparar() {
    const r = window.devicePixelRatio || 1, w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h) return false;
    lienzo.width = Math.round(w * r); lienzo.height = Math.round(h * r);
    ctx.setTransform(r, 0, 0, r, 0, 0); ctx.font = FUENTE; ctx.textBaseline = 'top';
    cw = ctx.measureText('M').width; ch = 15;
    p = plano(Math.floor(w / cw), Math.floor(h / ch));
    // Dos capas fijas: la fachada normal y la misma fachada iluminada, que se usa para el barrido de luz.
    capaBase = capa(lienzo.width, lienzo.height); capaLuz = capa(lienzo.width, lienzo.height);
    for (const [c, claro] of [[capaBase, false], [capaLuz, true]]) {
      const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.font = FUENTE; g.textBaseline = 'top';
      for (const k of p.celdas) { g.fillStyle = claro && k.tipo !== 'lema' ? '#FFFFFF' : COLOR[k.tipo]; g.fillText(k.ch, k.x * cw, k.y * ch); }
    }
    return true;
  }

  function dibujar(t) {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, lienzo.width, lienzo.height); ctx.drawImage(capaBase, 0, 0); ctx.restore();
    const s = t / 1000;

    // Barrido de luz diagonal: cruza la fachada cada 13 segundos.
    if (!quieto.matches) {
      const fase = (s % 13) / 9;
      if (fase <= 1) {
        const x = -w * 0.25 + fase * w * 1.5, ancho = w * 0.12;
        ctx.save(); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + ancho, 0); ctx.lineTo(x + ancho - h * 0.35, h); ctx.lineTo(x - h * 0.35, h); ctx.closePath(); ctx.clip();
        ctx.globalAlpha = 0.5 * Math.sin(Math.PI * fase); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(capaLuz, 0, 0); ctx.restore();
      }
    }

    // Ventanas que se encienden y apagan despacio.
    ctx.font = FUENTE; ctx.textBaseline = 'top';
    for (const v of p.ventanas) {
      v.luz += (v.meta - v.luz) * 0.06;
      if (v.luz < 0.03) continue;
      ctx.globalAlpha = v.luz; ctx.fillStyle = '#FFC800';
      ctx.fillText('#', v.x * cw, v.y * ch); ctx.fillText('#', (v.x + 1) * cw, v.y * ch);
      for (let f = 1; f < 3; f++) { ctx.fillText('#', v.x * cw, (v.y + f) * ch); ctx.fillText('#', (v.x + 1) * cw, (v.y + f) * ch); }
    }

    // Estrellas que titilan.
    ctx.fillStyle = COLOR.estrella;
    for (const e of p.estrellas) { ctx.globalAlpha = 0.35 + 0.45 * (quieto.matches ? 0.5 : 0.5 + 0.5 * Math.sin(s * 1.3 + e.fase)); ctx.fillText(e.fase > 4 ? '+' : '.', e.x * cw, e.y * ch); }

    // Banderas: cada columna ondea con un pequeño desfase.
    ctx.globalAlpha = 0.95;
    for (const b of p.banderas) {
      for (let i = 0; i < 7; i++) {
        const onda = quieto.matches ? 0 : Math.round(Math.sin(s * 2.2 + i * 0.7 + b.fase) * 0.6);
        BANDERA.forEach((c, f) => { ctx.fillStyle = c; ctx.fillText(i % 2 ? '=' : '#', (b.x + i) * cw, (b.y + f + onda) * ch); });
      }
    }
    ctx.globalAlpha = 1;
  }

  function encenderVentanas(n) {
    for (let i = 0; i < n; i++) { const v = p.ventanas[Math.floor(Math.random() * p.ventanas.length)]; if (v) v.meta = v.meta ? 0 : 0.35 + Math.random() * 0.5; }
  }

  function vuelta(t) {
    if (!lienzo.isConnected) return; // La portada se desmontó: se detiene solo.
    cuadro = requestAnimationFrame(vuelta);
    if (!visible || t - previo < 66) return; // Unos 15 cuadros por segundo bastan.
    if (Math.floor(t / 1400) !== Math.floor(previo / 1400)) encenderVentanas(3);
    previo = t; dibujar(t);
  }

  function iniciar() {
    cancelAnimationFrame(cuadro);
    if (!preparar()) return;
    encenderVentanas(Math.ceil(p.ventanas.length * 0.18));
    p.ventanas.forEach((v) => { v.luz = v.meta; });
    dibujar(performance.now());
    if (!quieto.matches) cuadro = requestAnimationFrame(vuelta);
  }

  new ResizeObserver(() => iniciar()).observe(lienzo);
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; }).observe(lienzo);
  quieto.addEventListener('change', iniciar);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
}
