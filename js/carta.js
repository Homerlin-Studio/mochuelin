// La carta se dibuja en un lienzo: lo que se ve en el móvil es exactamente lo que sale en el PDF.
const BASE = new URL('../fonts/', import.meta.url).href;
export const FUENTES = { Bricolage: 'bricolage', Shrikhand: 'shrikhand', Limelight: 'limelight', 'Special Elite': 'special-elite', Monoton: 'monoton', Bangers: 'bangers',
  Cinzel: 'cinzel', Caveat: 'caveat', 'Press Start': 'press-start-2p', Playfair: 'playfair', 'Playfair It': 'playfair-italic', Abril: 'abril-fatface', Fredoka: 'fredoka' };
const cargadas = {};
export function cargarFuentes(lista) {
  return Promise.all(lista.map((n) => (cargadas[n] ||= (async () => {
    const src = globalThis.__FUENTES?.[FUENTES[n]] || BASE + FUENTES[n] + '.woff2';
    const f = new FontFace(n, `url(${src})`); await f.load(); document.fonts.add(f);
  })().catch(() => { delete cargadas[n]; }))));
}

const TAU = Math.PI * 2;
const azar = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const rect = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
const marco = (c, x, y, w, h, g, col) => { c.strokeStyle = col; c.lineWidth = g; c.strokeRect(x, y, w, h); };
const circ = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const linea = (c, x1, y1, x2, y2, g, col) => { c.strokeStyle = col; c.lineWidth = g; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
function buho(c, x, y, s, tinta, papel) { // carita de Mochuelín, sello de la casa
  c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round';
  c.fillStyle = tinta; c.beginPath(); c.ellipse(0, 0, 50, 42, 0, 0, TAU); c.fill();
  circ(c, -20, 0, 16, papel); circ(c, 20, 0, 16, papel); circ(c, -18, 1, 8, tinta); circ(c, 18, 1, 8, tinta);
  c.strokeStyle = papel; c.lineWidth = 7; c.beginPath(); c.moveTo(-42, -17); c.quadraticCurveTo(-20, -27, -3, -11); c.moveTo(42, -17); c.quadraticCurveTo(20, -27, 3, -11); c.stroke();
  c.fillStyle = papel; c.beginPath(); c.moveTo(-7, 12); c.lineTo(7, 12); c.lineTo(0, 25); c.fill(); c.restore();
}
function hoja(c, x, y, l, ang, col) { c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, -l * 0.32, l, 0); c.quadraticCurveTo(l * 0.5, l * 0.32, 0, 0); c.fill(); c.restore(); }
function limon(c, x, y, r, ang) { c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = '#F6C927'; c.beginPath(); c.ellipse(0, 0, r, r * 0.74, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(r * 0.95, 0, r * 0.2, r * 0.16, 0, 0, TAU); c.fill(); c.strokeStyle = '#FFF1B0'; c.lineWidth = r * 0.09; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r * 0.62, 3.5, 4.4); c.stroke(); c.restore(); }

// Cada plantilla: fondo + estilos de texto. t=[fuente, tamaño, color, opciones]
export const PLANTILLAS = [
  { id: 'mantel', nombre: 'Mantel de cuadros', caja: [150, 190], alin: 'center', mayus: false,
    titulo: ['Shrikhand', 104, '#C5281C'], fecha: ['Bricolage', 27, '#6B2A22'], sec: ['Shrikhand', 44, '#1F6B4A'], plato: ['Shrikhand', 45, '#2B1512'], desc: ['Bricolage', 26, '#5B4640'], can: ['Bricolage', 24, '#C5281C'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#fff'); const s = W / 20; for (let y = 0; y < H / s; y++) for (let x = 0; x < 20; x++) { if (x % 2 && y % 2) rect(c, x * s, y * s, s, s, '#D8321F'); else if (x % 2 || y % 2) rect(c, x * s, y * s, s, s, '#F0998E'); }
      rect(c, 92, 92, W - 184, H - 184, '#fff'); marco(c, 112, 112, W - 224, H - 224, 5, '#C5281C'); } },
  { id: 'estrella', nombre: 'Alta cocina', caja: [210, 220], alin: 'left', aire: 1.35,
    titulo: ['Playfair', 82, '#1B1B1B'], fecha: ['Bricolage', 23, '#77736B'], sec: ['Playfair It', 34, '#A07A35'], plato: ['Playfair', 40, '#1B1B1B'], desc: ['Bricolage', 23, '#77736B'], can: ['Playfair It', 25, '#A07A35'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#F4F4F1'); rect(c, 100, 100, 3, H - 200, '#A07A35'); buho(c, W - 150, H - 150, 0.62, '#1B1B1B', '#F4F4F1'); } },
  { id: 'vinilo', nombre: 'Cara A, cara B', caja: [130, 150], alin: 'left', num: 'pista', arriba: 330,
    titulo: ['Abril', 96, '#FFF3DC'], fecha: ['Bricolage', 26, '#F7B733'], sec: ['Abril', 40, '#F7B733'], plato: ['Bricolage', 39, '#FFF3DC'], desc: ['Bricolage', 24, '#E3BFA8'], can: ['Bricolage', 25, '#F7B733'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#8A2F1D'); const x = W - 190, y = 170; circ(c, x, y, 420, '#16110F'); c.lineWidth = 2; for (let r = 170; r < 412; r += 9) { c.strokeStyle = r % 4 ? '#2B2422' : '#3A312E'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); } circ(c, x, y, 150, '#F7B733'); buho(c, x, y - 48, 0.95, '#8A2F1D', '#F7B733'); circ(c, x, y + 42, 13, '#8A2F1D');
      ['#F7B733', '#E8772E', '#C94A26'].forEach((k, i) => rect(c, 0, H - 72 + i * 24, W, 24, k)); }, anchoTitulo: 0.62 },
  { id: 'deco', nombre: 'Art déco', caja: [200, 260], alin: 'center', mayus: true,
    titulo: ['Limelight', 86, '#E8C56A'], fecha: ['Cinzel', 25, '#CFE3DA'], sec: ['Limelight', 40, '#E8C56A'], plato: ['Limelight', 37, '#FBF6E6'], desc: ['Playfair It', 27, '#A9C9BD'], can: ['Cinzel', 21, '#E8C56A'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#0E3B36'); const o = '#E8C56A'; marco(c, 50, 50, W - 100, H - 100, 6, o); marco(c, 70, 70, W - 140, H - 140, 2, o);
      for (const [x, y, a] of [[70, 70, 0], [W - 70, 70, 1], [W - 70, H - 70, 2], [70, H - 70, 3]]) { c.save(); c.translate(x, y); c.rotate(a * TAU / 4); c.strokeStyle = o; for (let r = 34; r <= 150; r += 29) { c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r, 0, TAU / 4); c.stroke(); } for (let i = 1; i < 6; i++) { const g = i * TAU / 24; linea(c, Math.cos(g) * 34, Math.sin(g) * 34, Math.cos(g) * 150, Math.sin(g) * 150, 2.5, o); } c.restore(); }
      for (const y of [70, H - 70]) for (let i = -4; i <= 4; i++) linea(c, W / 2, y, W / 2 + i * 34, y + (y < 100 ? 1 : -1) * (92 - Math.abs(i) * 13), 3, o); } },
  { id: 'pizarra', nombre: 'Pizarra del bar', caja: [150, 180], alin: 'center',
    titulo: ['Caveat', 128, '#fff'], fecha: ['Caveat', 40, '#F6E27A'], sec: ['Caveat', 62, '#F6E27A'], plato: ['Caveat', 58, '#fff'], desc: ['Caveat', 36, '#C9D3CF'], can: ['Caveat', 37, '#FFB0A3'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#9A6233'); for (let i = 0; i < 26; i++) linea(c, 0, i * H / 26 + 9, W, i * H / 26 + (i % 3) * 7, 2, 'rgba(70,35,10,.3)'); rect(c, 56, 56, W - 112, H - 112, '#26332F'); const r = azar(7); c.lineCap = 'round'; for (let i = 0; i < 55; i++) { const x = 90 + r() * (W - 340), y = 90 + r() * (H - 200); linea(c, x, y, x + 120 + r() * 120, y - 20 + r() * 30, 18 + r() * 40, 'rgba(255,255,255,.017)'); } } },
  { id: 'neon', nombre: 'Neón', caja: [130, 170], alin: 'center',
    titulo: ['Monoton', 88, '#FF5CC8', { brillo: '#FF1FA8' }], fecha: ['Bricolage', 27, '#8DF3FF'], sec: ['Fredoka', 37, '#5EF1FF', { brillo: '#00A0FF' }], plato: ['Fredoka', 43, '#fff', { brillo: '#8A4DFF' }], desc: ['Bricolage', 25, '#B9A9DE'], can: ['Bricolage', 25, '#FFE45C'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#150B2E'); for (let y = 0; y < H; y += 56) { linea(c, 0, y, W, y, 3, '#1E1140'); for (let x = (y / 56) % 2 ? 0 : 66; x < W; x += 132) linea(c, x, y, x, y + 56, 3, '#1E1140'); }
      for (const [d, k, b] of [[52, '#FF5CC8', '#FF1FA8'], [74, '#5EF1FF', '#00C2FF']]) { c.save(); c.shadowColor = b; c.shadowBlur = 34; c.strokeStyle = k; c.lineWidth = 6; c.beginPath(); c.roundRect(d, d, W - 2 * d, H - 2 * d, 60 - (d - 52)); c.stroke(); c.stroke(); c.restore(); } } },
  { id: 'azulejo', nombre: 'Azulejos', caja: [215, 245], alin: 'center',
    titulo: ['Abril', 84, '#17409A'], fecha: ['Bricolage', 25, '#17409A'], sec: ['Abril', 38, '#D79A1C'], plato: ['Abril', 39, '#12275C'], desc: ['Bricolage', 24, '#4B5C8A'], can: ['Bricolage', 24, '#B87A08'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#fff'); const s = W / 8, az = '#17409A', am = '#F0B429'; const n = Math.ceil(H / s); const dy = (H - n * s) / 2;
      for (let y = 0; y < n; y++) for (let x = 0; x < 8; x++) { if (x > 0 && x < 7 && y > 0 && y < n - 1) continue; const a = x * s, b = dy + y * s; rect(c, a, b, s, s, '#F7FAFF'); for (const [i, k] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { c.save(); c.beginPath(); c.rect(a, b, s, s); c.clip(); circ(c, a + i * s, b + k * s, s * 0.36, az); circ(c, a + i * s, b + k * s, s * 0.25, '#F7FAFF'); circ(c, a + i * s, b + k * s, s * 0.14, am); c.restore(); } for (let k = 0; k < 8; k++) hoja(c, a + s / 2, b + s / 2, s * 0.32, k * TAU / 8, k % 2 ? am : az); circ(c, a + s / 2, b + s / 2, s * 0.06, '#fff'); marco(c, a, b, s, s, 2.5, '#C9D5EC'); }
      rect(c, s, dy + s, W - 2 * s, (n - 2) * s, '#fff'); marco(c, s + 14, dy + s + 14, W - 2 * s - 28, (n - 2) * s - 28, 4, az); } },
  { id: 'comic', nombre: 'Cómic', caja: [130, 150], alin: 'left', num: 'bola',
    titulo: ['Bangers', 128, '#FFE11A', { borde: '#111', g: 16 }], fecha: ['Bangers', 34, '#111'], sec: ['Bangers', 54, '#fff', { borde: '#111', g: 11 }], plato: ['Bangers', 49, '#111'], desc: ['Bricolage', 25, '#2B2B2B'], can: ['Bangers', 29, '#D3122A'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#27A9E8'); for (let i = 0; i < 24; i += 2) { c.fillStyle = '#5CC3F2'; c.beginPath(); c.moveTo(W / 2, 270); c.arc(W / 2, 270, H * 1.2, i * TAU / 24, (i + 1) * TAU / 24); c.fill(); }
      for (let y = 0; y < 26; y++) for (let x = 0; x < 60; x++) { const r = 10 - y * 0.4; if (r > 1) circ(c, x * 22 + (y % 2) * 11, H - y * 19, r, '#D3122A'); } }, panel(c, x, y, w, h) { c.save(); c.translate(x, y); rect(c, 12, 12, w, h, '#111'); rect(c, 0, 0, w, h, '#fff'); marco(c, 0, 0, w, h, 8, '#111'); c.restore(); } },
  { id: 'comanda', nombre: 'Comanda de cocina', caja: [190, 190], alin: 'left', num: 'x1', mayus: true, puntos: true,
    titulo: ['Special Elite', 74, '#1d1d1d'], fecha: ['Special Elite', 27, '#1d1d1d'], sec: ['Special Elite', 34, '#1d1d1d', { caja: '#1d1d1d', papel: '#FDFCF7' }], plato: ['Special Elite', 34, '#1d1d1d'], desc: ['Special Elite', 24, '#5b5b5b'], can: ['Special Elite', 25, '#C2261B'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#A9B4B8'); rect(c, 0, 0, W, 86, '#7D898E'); rect(c, 0, 80, W, 7, '#5E6A6F'); c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 40; c.shadowOffsetY = 16; c.fillStyle = '#FDFCF7'; c.beginPath(); c.moveTo(110, 60); c.lineTo(W - 110, 60); c.lineTo(W - 110, H - 90); const n = 34, p = (W - 220) / n; for (let i = 1; i <= n; i++) c.lineTo(W - 110 - i * p, H - 90 + (i % 2 ? 24 : 0)); c.fill(); c.restore(); for (let i = 0; i < 4; i++) circ(c, W * (0.2 + i * 0.2), 44, 21, '#E9EEF0'); } },
  { id: 'concierto', nombre: 'Cartel de concierto', caja: [120, 130], alin: 'center', mayus: true, crece: true,
    titulo: ['Bangers', 168, '#F3E9D2'], fecha: ['Bricolage', 30, '#F3E9D2'], sec: ['Bangers', 42, '#1A1A1A', { caja: '#FFB52E', papel: '#1A1A1A' }], plato: ['Bangers', 58, '#F3E9D2'], desc: ['Bricolage', 25, '#FFD9C7'], can: ['Bricolage', 25, '#FFB52E'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#D1361F'); for (let i = 0; i < 40; i += 2) { c.fillStyle = '#BC2B16'; c.beginPath(); c.moveTo(W / 2, H); c.arc(W / 2, H, H * 1.3, Math.PI + i * Math.PI / 40, Math.PI + (i + 1) * Math.PI / 40); c.fill(); } const r = azar(11); for (let i = 0; i < 900; i++) circ(c, r() * W, r() * H, r() * 2.6, 'rgba(243,233,210,.35)'); marco(c, 40, 40, W - 80, H - 80, 12, '#F3E9D2'); } },
  { id: 'arcade', nombre: 'Máquina recreativa', caja: [120, 160], alin: 'center', mayus: true, num: 'nivel',
    titulo: ['Press Start', 56, '#FFE600', { sombra: '#E4002B' }], fecha: ['Press Start', 19, '#fff'], sec: ['Press Start', 27, '#00E5FF'], plato: ['Press Start', 25, '#fff'], desc: ['Bricolage', 25, '#9AA0D6'], can: ['Press Start', 16, '#55FF7A'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#0B0B2B'); const r = azar(5); for (let i = 0; i < 130; i++) { const s = r() > 0.8 ? 8 : 4; rect(c, r() * W, r() * H, s, s, ['#fff', '#6C72C9', '#FFE600'][i % 3]); } const s = 20; for (let x = 0; x < W; x += s) for (const y of [36, H - 56]) rect(c, x, y, s - 4, s - 4, ['#E4002B', '#FFE600', '#55FF7A', '#00E5FF'][(x / s) % 4]);
      const inv = ['00100000100', '00010001000', '00111111100', '01101110110', '11111111111', '10111111101', '10100000101', '00011011000']; [[0.13, '#55FF7A'], [0.5, '#00E5FF'], [0.87, '#FF5CC8']].forEach(([fx, k]) => inv.forEach((l, j) => [...l].forEach((b, i) => b === '1' && rect(c, W * fx - 38 + i * 7, H - 140 + j * 7, 7, 7, k)))); } },
  { id: 'limonero', nombre: 'Bajo el limonero', caja: [190, 330], alin: 'center',
    titulo: ['Abril', 88, '#23543A'], fecha: ['Playfair It', 30, '#4E7A5F'], sec: ['Playfair It', 44, '#C98F00'], plato: ['Abril', 39, '#23543A'], desc: ['Playfair It', 27, '#5F7A6A'], can: ['Bricolage', 24, '#C98F00'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#EAF4F7'); const r = azar(3); const rama = (x, y, m) => { c.save(); c.translate(x, y); c.scale(m, 1); for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 40 + r() * 230; hoja(c, Math.cos(a) * d, Math.sin(a) * d * 0.62, 95 + r() * 60, a + r() - 0.5, ['#2F6E4B', '#4C9163', '#79B07F'][i % 3]); } [[60, 60, 66], [215, 30, 56], [130, 165, 52]].forEach(([a, b, q], i) => limon(c, a, b, q, i * 0.9 + 0.4)); c.restore(); }; rama(0, 0, 1); rama(W, 0, -1); c.save(); c.translate(0, H); c.scale(1, -1); rama(0, 0, 1); rama(W, 0, -1); c.restore(); } },
  // Para impresoras en blanco y negro: papel blanco, trazo negro y ningún fondo que gaste tinta.
  { id: 'bn-imprenta', bn: true, nombre: 'Imprenta clásica', caja: [200, 240], alin: 'center',
    titulo: ['Abril', 92, '#000'], fecha: ['Playfair It', 30, '#333'], sec: ['Playfair It', 42, '#000'], plato: ['Playfair', 41, '#000'], desc: ['Playfair It', 27, '#444'], can: ['Bricolage', 24, '#222'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#fff'); marco(c, 60, 60, W - 120, H - 120, 8, '#000'); marco(c, 80, 80, W - 160, H - 160, 2, '#000'); for (const [x, y, a] of [[80, 80, 0], [W - 80, 80, 1], [W - 80, H - 80, 2], [80, H - 80, 3]]) { c.save(); c.translate(x, y); c.rotate(a * TAU / 4); for (let i = 0; i < 5; i++) hoja(c, 14, 14, i % 2 ? 78 : 104, i * TAU / 16, '#000'); c.restore(); }
      for (const y of [80, H - 80]) { rect(c, W / 2 - 90, y - 34, 180, 68, '#fff'); buho(c, W / 2, y, 0.72, '#000', '#fff'); } } },
  { id: 'bn-mantel', bn: true, nombre: 'Mantel a rayas', caja: [170, 200], alin: 'center',
    titulo: ['Shrikhand', 104, '#000'], fecha: ['Bricolage', 27, '#333'], sec: ['Shrikhand', 44, '#fff', { borde: '#000', g: 8 }], plato: ['Shrikhand', 45, '#000'], desc: ['Bricolage', 26, '#444'], can: ['Bricolage', 24, '#222'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#fff'); const s = W / 20; c.save(); c.beginPath(); c.rect(0, 0, W, H); c.rect(106, 106, W - 212, H - 212); c.clip('evenodd'); for (let x = 0; x < W; x += s * 2) for (let i = 1; i < 6; i++) linea(c, x + i * s / 6, 0, x + i * s / 6, H, 2.4, '#000'); for (let y = 0; y < H; y += s * 2) for (let i = 1; i < 6; i++) linea(c, 0, y + i * s / 6, W, y + i * s / 6, 2.4, '#000'); c.restore(); marco(c, 106, 106, W - 212, H - 212, 7, '#000'); marco(c, 124, 124, W - 248, H - 248, 2.5, '#000'); } },
  { id: 'bn-partitura', bn: true, nombre: 'Partitura', caja: [180, 330], alin: 'center',
    titulo: ['Playfair', 88, '#000'], fecha: ['Playfair It', 30, '#333'], sec: ['Playfair It', 44, '#000'], plato: ['Playfair', 40, '#000'], desc: ['Bricolage', 25, '#444'], can: ['Playfair It', 28, '#222'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#fff'); const nota = (x, y, d) => { c.save(); c.translate(x, y); c.rotate(-0.35); c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, 0, 17, 12, 0, 0, TAU); c.fill(); c.restore(); linea(c, x + (d < 0 ? 14 : -14), y, x + (d < 0 ? 14 : -14), y + d * 86, 4.5, '#000'); };
      for (const y of [110, H - 214]) { for (let i = 0; i < 5; i++) linea(c, 90, y + i * 26, W - 90, y + i * 26, 2.5, '#000'); linea(c, 90, y, 90, y + 104, 5, '#000'); linea(c, W - 104, y, W - 104, y + 104, 3, '#000'); rect(c, W - 96, y - 1, 9, 106, '#000'); rect(c, 118, y - 12, 116, 128, '#fff'); buho(c, 176, y + 52, 1.05, '#000', '#fff');
        const r = azar(y < 300 ? 9 : 21); let x = 300; for (let k = 0; x < W - 330; k++) { const a = y + 13 * Math.floor(2 + r() * 6), b = y + 13 * Math.floor(2 + r() * 6); if (k % 3 === 2) { nota(x, a, a > y + 52 ? -1 : 1); x += 92; } else { nota(x, a, -1); nota(x + 74, b, -1); c.fillStyle = '#000'; c.beginPath(); c.moveTo(x + 12, a - 88); c.lineTo(x + 90, b - 88); c.lineTo(x + 90, b - 72); c.lineTo(x + 12, a - 72); c.fill(); x += 158; } if (k % 2) { linea(c, x - 34, y, x - 34, y + 104, 2.5, '#000'); } } } } },
  { id: 'bn-deco', bn: true, nombre: 'Art déco a línea', caja: [200, 260], alin: 'center', mayus: true,
    titulo: ['Limelight', 86, '#000'], fecha: ['Cinzel', 25, '#222'], sec: ['Limelight', 40, '#000'], plato: ['Limelight', 37, '#000'], desc: ['Playfair It', 27, '#444'], can: ['Cinzel', 21, '#222'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#fff'); const o = '#000'; marco(c, 50, 50, W - 100, H - 100, 7, o); marco(c, 70, 70, W - 140, H - 140, 2, o);
      for (const [x, y, a] of [[70, 70, 0], [W - 70, 70, 1], [W - 70, H - 70, 2], [70, H - 70, 3]]) { c.save(); c.translate(x, y); c.rotate(a * TAU / 4); c.strokeStyle = o; for (let r = 34; r <= 150; r += 29) { c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r, 0, TAU / 4); c.stroke(); } for (let i = 1; i < 6; i++) { const g = i * TAU / 24; linea(c, Math.cos(g) * 34, Math.sin(g) * 34, Math.cos(g) * 150, Math.sin(g) * 150, 2.5, o); } c.restore(); }
      for (const y of [70, H - 70]) for (let i = -4; i <= 4; i++) linea(c, W / 2, y, W / 2 + i * 34, y + (y < 100 ? 1 : -1) * (92 - Math.abs(i) * 13), 3, o); } },
  { id: 'bn-maquina', bn: true, nombre: 'Escrita a máquina', caja: [170, 190], alin: 'left', num: 'x1', mayus: true,
    titulo: ['Special Elite', 76, '#000'], fecha: ['Special Elite', 27, '#222'], sec: ['Special Elite', 34, '#000', { caja: '#000', papel: '#fff' }], plato: ['Special Elite', 35, '#000'], desc: ['Special Elite', 25, '#444'], can: ['Special Elite', 25, '#222'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#fff'); c.setLineDash([16, 12]); marco(c, 70, 70, W - 140, H - 140, 3.5, '#000'); c.setLineDash([]); buho(c, W - 160, 160, 0.9, '#000', '#fff'); const r = azar(13); for (let x = 110; x < 430;) { const a = 3 + r() * 9; rect(c, x, H - 168, a, 66, '#000'); x += a + 4 + r() * 7; } }, anchoTitulo: 0.84 },
  { id: 'bn-cartel', bn: true, nombre: 'Cartel de sala', caja: [130, 150], alin: 'center', mayus: true, crece: true,
    titulo: ['Bangers', 160, '#fff', { borde: '#000', g: 15 }], fecha: ['Bricolage', 30, '#000'], sec: ['Bangers', 42, '#000', { caja: '#000', papel: '#fff' }], plato: ['Bangers', 56, '#000'], desc: ['Bricolage', 25, '#444'], can: ['Bricolage', 25, '#222'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#fff'); marco(c, 44, 44, W - 88, H - 88, 11, '#000'); marco(c, 64, 64, W - 128, H - 128, 2.5, '#000'); } },
  { id: 'bn-colorear', bn: true, nombre: 'Para colorear', caja: [150, 345], alin: 'center',
    titulo: ['Fredoka', 88, '#fff', { borde: '#000', g: 9 }], fecha: ['Bricolage', 28, '#222'], sec: ['Fredoka', 40, '#000'], plato: ['Fredoka', 42, '#000'], desc: ['Bricolage', 25, '#444'], can: ['Bricolage', 25, '#222'],
    fondo(c, W, H) { rect(c, 0, 0, W, H, '#fff'); COLOREAR.forEach(([k, x, y, e, g]) => { c.save(); c.translate(x * W, y < 0 ? H + y : y); c.rotate(g); c.scale(e, e); c.lineWidth = 3.4; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#000'; for (const d of DIBUJOS[k]) { const p = new Path2D(d); if (/z$/i.test(d)) { c.fillStyle = '#fff'; c.fill(p); } c.stroke(p); } c.restore(); }); } },
];
// Dibujos a línea de «Para colorear», centrados en 0,0 y de unos 100 puntos
const DIBUJOS = {
  buho: ['M-20 94v8M-30 102h20M20 94v8M10 102h20', 'M-56 16C-80 32-80 66-66 82c14-6 22-26 22-46z', 'M56 16C80 32 80 66 66 82c-14-6-22-26-22-46z', 'M-63-14C-64-44-36-56 0-56s64 12 63 42c-1 12-5 18-5 30 8 50-14 82-58 82s-66-32-58-82c0-12-4-18-5-30z', 'M0 22c-26 0-37 18-34 40 2 18 14 29 34 29s32-11 34-29C37 40 26 22 0 22z', 'M-18 44q6 8 12 0M6 44q6 8 12 0M-6 60q6 8 12 0M-16 74q6 7 12 0M4 74q6 7 12 0', 'M-52-8a25 25 0 1 0 50 0a25 25 0 1 0-50 0z', 'M2-8a25 25 0 1 0 50 0a25 25 0 1 0-50 0z', 'M-38-7a11 11 0 1 0 22 0a11 11 0 1 0-22 0z', 'M16-7a11 11 0 1 0 22 0a11 11 0 1 0-22 0z', 'M-64-30q30-16 62 8l-3 9q-28-20-56-8z', 'M64-30q-30-16-62 8l3 9q28-20 56-8z', 'M-12 6q12-9 24 0L0 23z', 'M-28-52c-19 2-27-22-9-30 2-16 27-20 36-8 10-13 36-8 37 9 18 7 11 31-8 29l-3 17q-26 7-50 0z'],
  limon: ['M-46 0c4-26 28-36 48-34 22 2 36 14 42 30l12 6-12 6c-8 18-24 28-44 26C-20 34-42 22-46 0z', 'M-24-8q8-14 24-14', 'M-38-20C-52-24-60-38-58-52c16 0 28 12 28 26z', 'M-56-50l22 26'],
  guitarra: ['M-8 62c-22-2-34-18-28-34 4-10 10-12 8-24-2-16 10-24 28-24S30-12 28 4c-2 12 4 14 8 24 6 16-6 32-28 34z', 'M-10 14a10 10 0 1 0 20 0a10 10 0 1 0-20 0z', 'M-5-92H5V6H-5z', 'M-10-112h20l-3 22H-7z', 'M-12 42h24', 'M-2-90V42M2-90V42'],
  nota: ['M-14 34a16 12 0 1 0-32 0a16 12 0 1 0 32 0z', 'M46 22a16 12 0 1 0-32 0a16 12 0 1 0 32 0z', 'M-14 34V-34L46-46v68', 'M-14-34L46-46v16l-60 12z'],
  copa: ['M-26-50h52C30-14 16 2 0 2S-30-14-26-50z', 'M-27-28q27 12 54 0', 'M0 2v44', 'M-20 48h40'],
  tomate: ['M0-26c34-14 58 4 56 32S30 48 0 48-54 34-56 6-34-40 0-26z', 'M0-26l-26-4 14 12-6 16L0-14 18-2l-6-16 14-12z', 'M0-26q0-10 8-16', 'M-40 6q0-12 10-18'],
  seta: ['M-14 4h28l6 40q-20 10-40 0z', 'M-54 6C-54-32-24-46 0-46s54 14 54 52q-54 14-108 0z', 'M-30-14a9 9 0 1 0 18 0a9 9 0 1 0-18 0z', 'M10-22a10 10 0 1 0 20 0a10 10 0 1 0-20 0z', 'M-8-34a6 6 0 1 0 12 0a6 6 0 1 0-12 0z'],
  cuchara: ['M-5-2H5V70H-5z', 'M-18-30a18 28 0 1 0 36 0a18 28 0 1 0-36 0z'],
  pizza: ['M-44-34h88L0 60z', 'M-50-50q50-18 100 0v17q-50-16-100 0z', 'M-22-12a9 9 0 1 0 18 0a9 9 0 1 0-18 0z', 'M6-14a9 9 0 1 0 18 0a9 9 0 1 0-18 0z', 'M-8 18a9 9 0 1 0 18 0a9 9 0 1 0-18 0z'],
};
const COLOREAR = [['guitarra', .1, 180, 1.15, -.35], ['tomate', .235, 110, 1.05, .1], ['nota', .24, 245, .95, 0], ['pizza', .365, 150, 1, -.25], ['buho', .5, 178, 1.32, 0], ['copa', .64, 150, 1.2, .15], ['limon', .765, 115, 1.05, .2], ['nota', .755, 245, .95, -.1], ['seta', .895, 165, 1.35, .12],
  ['limon', .09, -140, 1.2, -.3], ['cuchara', .19, -165, 1.35, .35], ['seta', .31, -120, 1.15, -.1], ['nota', .425, -170, 1.1, 0], ['tomate', .54, -125, 1.15, 0], ['copa', .66, -165, 1.25, -.12], ['pizza', .785, -130, 1.15, .25], ['guitarra', .915, -150, 1.1, .4]];
export const plantilla = (id) => PLANTILLAS.find((p) => p.id === id) || PLANTILLAS[0];
export const FORMATOS = { a4: ['A4', 1240, 1754, 595.28, 841.89], a5: ['A5', 1240, 1754, 419.53, 595.28], movil: ['Móvil', 1080, 1920, 405, 720] };

const pon = (c, [f, t], s) => { c.font = `${f === 'Bricolage' ? 600 : 400} ${t * s}px "${f}", sans-serif`; };
function partir(c, texto, ancho) {
  const out = []; let l = '';
  for (const p of texto.split(/ +/)) { const n = l ? l + ' ' + p : p; if (l && c.measureText(n).width > ancho) { out.push(l); l = p; } else l = n; }
  if (l) out.push(l); return out;
}
function componer(c, T, W, platos, cab, s, conTitulo) {
  const [mx] = T.caja; const ancho = W - 2 * mx; const aire = T.aire || 1; const o = []; let y = 0;
  const may = (t) => (T.mayus ? t.toUpperCase() : t);
  const abre = (f, t) => (f === 'Monoton' ? t.replace(/ /g, '\u00a0\u00a0 ') : t); // esa letra casi no deja espacio entre palabras
  const texto = (est, t, a, alto, sangria = 0, extra = {}) => { pon(c, est, extra.k ? s * extra.k : s); for (const l of partir(c, t, a - sangria)) { const h = est[1] * s * (extra.k || 1) * alto; o.push({ est, l, y: y + h * 0.5, k: extra.k || 1, sangria, ...extra }); y += h; } };
  if (conTitulo) {
    const a = ancho * (T.anchoTitulo || 1); let k = 1; pon(c, T.titulo, s);
    const larga = Math.max(...may(cab.nombre).split(/\s+/).map((p) => c.measureText(p).width)); if (larga > a) k = a / larga;
    if (T.arriba) y += T.arriba * 0.25 * s;
    texto(T.titulo, abre(T.titulo[0], may(cab.nombre)), a, 1.08, 0, { k }); y += 14 * s; if (cab.sub) texto(T.fecha, may(cab.sub), a, 1.35); y += 44 * s * aire;
  }
  let tipo = null;
  platos.forEach((p) => {
    if (p.tipo !== tipo) { tipo = p.tipo; const varios = platos.filter((q) => q.tipo === tipo).length > 1; if (o.length) y += 18 * s; texto(T.sec, may(tipo === 'postre' ? (varios ? 'Postres' : 'Postre') : varios ? 'Platos principales' : 'Plato principal'), ancho, 1.2, 0, { sec: true }); y += 22 * s * aire; }
    const san = T.num === 'bola' ? 84 * s : T.num === 'pista' ? 74 * s : T.num === 'x1' ? 62 * s : 0;
    const y0 = y; if (T.panel) y += 20 * s;
    if (T.num && T.num !== 'nivel') o.push({ num: T.num, n: p.n, y: y + T.plato[1] * s * 0.6, est: T.plato });
    if (T.num === 'nivel') texto(T.can, `NIVEL ${p.n}`, ancho, 1.9);
    texto(T.plato, may(p.titulo), ancho - (T.panel ? 30 * s : 0), 1.16, san, { k: T.crece ? 1.12 - Math.min(p.n - 1, 5) * 0.03 : 1 });
    if (p.como_comer) { y += 5 * s; texto(T.desc, p.como_comer, ancho - (T.panel ? 30 * s : 0), 1.3, san, { k: 1.14 }); }
    const pie = [p.cancion && '♪ ' + p.cancion, p.autor && (T.mayus ? 'por ' : 'por ') + p.autor].filter(Boolean).join('  ·  ');
    if (pie) { y += 7 * s; texto(T.can, may(pie), ancho - (T.panel ? 30 * s : 0), 1.3, san, { k: 1.1 }); }
    if (T.panel) { y += 18 * s; o.unshift({ panel: true, y: y0, h: y - y0 }); }
    y += (T.panel ? 26 : 34) * s * aire;
  });
  return { o, alto: y - 30 * s };
}
function pintar(c, T, W, H, bloque, s) {
  const [mx, my] = T.caja; const y0 = T.alin === 'center' ? my + Math.max(0, (H - 2 * my - bloque.alto) / 2) : my + Math.max(0, Math.min(90, (H - 2 * my - bloque.alto) / 2));
  c.textBaseline = 'middle';
  for (const b of bloque.o) {
    const y = y0 + b.y;
    if (b.panel) { T.panel(c, mx - 22, y, W - 2 * mx + 44, b.h); continue; }
    if (b.num) {
      c.textAlign = 'center';
      if (b.num === 'bola') { circ(c, mx + 32 * s, y, 32 * s, '#111'); circ(c, mx + 32 * s, y, 27 * s, '#FFE11A'); pon(c, ['Bangers', 36], s); c.fillStyle = '#111'; c.fillText(b.n, mx + 31 * s, y + 2 * s); }
      else { c.textAlign = 'left'; pon(c, T.plato, s); c.fillStyle = T.can[2]; c.fillText(b.num === 'pista' ? String(b.n).padStart(2, '0') : '1x', mx, y); }
      continue;
    }
    const [, t, color, op = {}] = b.est; pon(c, b.est, s * b.k); c.textAlign = T.alin;
    const x = T.alin === 'center' ? W / 2 : mx + b.sangria;
    if (op.caja && b.sec) { const w = c.measureText(b.l).width + 44 * s, h = t * s * 1.35; rect(c, T.alin === 'center' ? x - w / 2 : x - 12, y - h / 2, w, h, op.caja); c.fillStyle = op.papel; c.fillText(b.l, x + (T.alin === 'center' ? 0 : 10 * s), y + t * s * 0.05); continue; }
    if (op.borde) { c.strokeStyle = op.borde; c.lineWidth = op.g * s * b.k; c.lineJoin = 'round'; c.strokeText(b.l, x, y); }
    if (op.sombra) { c.fillStyle = op.sombra; c.fillText(b.l, x + 6 * s, y + 6 * s); }
    c.save(); if (op.brillo) { c.shadowColor = op.brillo; c.shadowBlur = 26 * s * c.getTransform().a; } c.fillStyle = color; c.fillText(b.l, x, y); c.restore();
  }
}
/** Devuelve un lienzo por página. */
export async function dibujar(j, idPlantilla, formato, escala = 1) {
  const T = plantilla(idPlantilla); await cargarFuentes([...new Set(['titulo', 'fecha', 'sec', 'plato', 'desc', 'can'].map((k) => T[k][0]))]);
  const [, W, H] = FORMATOS[formato];
  const f = j.fecha && new Date(j.fecha);
  const cab = { nombre: j.nombre, sub: [f && f.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })].filter(Boolean).join(' · ') };
  const platos = j.platos.map((p, i) => ({ ...p, n: i + 1, cancion: p.cancion && [p.cancion.titulo, p.cancion.artista].filter(Boolean).join(', '), autor: p.autor && j.comensales.find((x) => x.id === p.autor)?.nombre }));
  // En la carta la autoría sigue la norma de la jornada, también para el plato de quien la mira
  // En una jornada sorpresa la carta no cuenta cómo se come lo que aún no se ha servido, tampoco lo propio: delataría de quién es
  if (j.autoria !== 'nombre' && j.estado !== 'terminada') platos.forEach((p) => { p.autor = null; if (!p.destapado) p.como_comer = null; });
  const med = document.createElement('canvas').getContext('2d'); const util = H - 2 * T.caja[1]; const min = formato === 'movil' ? 0.7 : 0.62;
  let pag = null, s;
  for (let n = 1; !pag; n++) for (s = 1.3; s >= min - 1e-6 || n >= platos.length; s -= 0.04) {
    const por = Math.ceil(platos.length / n); const g = Array.from({ length: n }, (_, i) => platos.slice(i * por, (i + 1) * por)).filter((x) => x.length);
    const b = g.map((x, i) => componer(med, T, W, x, cab, s, i === 0));
    if (b.every((x) => x.alto <= util) || s < 0.3) { pag = b; break; }
  }
  return pag.map((b) => { const c = document.createElement('canvas'); c.width = Math.round(W * escala); c.height = Math.round(H * escala); const x = c.getContext('2d'); x.scale(escala, escala); T.fondo(x, W, H); pintar(x, T, W, H, b, s); return c; });
}

export const aBlob = (c, t, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('No he podido dibujar la carta.'))), t, q));
export async function pdf(j, idPlantilla, formato) { return aPdf(await dibujar(j, idPlantilla, formato, 2), formato); }
/** Mete cada lienzo en una página. */
export async function aPdf(lienzos, formato = 'a4') {
  const [, , , pw, ph] = FORMATOS[formato];
  const enc = new TextEncoder(); const partes = []; const pos = []; let n = 0;
  const mete = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); n += b.length; };
  const obj = (i, x) => { pos[i] = n; mete(`${i} 0 obj\n`); x(); mete('\nendobj\n'); };
  mete('%PDF-1.4\n%\u00ff\u00ff\n');
  obj(1, () => mete('<</Type/Catalog/Pages 2 0 R>>'));
  obj(2, () => mete(`<</Type/Pages/Count ${lienzos.length}/Kids[${lienzos.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
  for (let i = 0; i < lienzos.length; i++) {
    const c = lienzos[i]; const a = 3 + i * 3; const img = new Uint8Array(await (await aBlob(c, 'image/jpeg', 0.93)).arrayBuffer()); const d = `q ${pw} 0 0 ${ph} 0 0 cm /I Do Q`;
    obj(a, () => mete(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pw} ${ph}]/Resources<</XObject<</I ${a + 1} 0 R>>>>/Contents ${a + 2} 0 R>>`));
    obj(a + 1, () => { mete(`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${img.length}>>stream\n`); mete(img); mete('\nendstream'); });
    obj(a + 2, () => mete(`<</Length ${d.length}>>stream\n${d}\nendstream`));
  }
  const x = n; mete(`xref\n0 ${pos.length}\n0000000000 65535 f \n`); for (let i = 1; i < pos.length; i++) mete(String(pos[i]).padStart(10, '0') + ' 00000 n \n');
  mete(`trailer\n<</Size ${pos.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(partes, { type: 'application/pdf' });
}
export async function imagen(j, id, formato) { return aBlob((await dibujar(j, id, formato, 1.5))[0], 'image/png'); }
