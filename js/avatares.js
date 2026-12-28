// El armario de Mochuelín: cada avatar son unas cuantas piezas dibujadas sobre el mismo mochuelo.
// Capas, de atrás hacia delante: atras · cuerpo · (ojos, cejas y pico) · cara · cabeza · mano.
// Coordenadas del mochuelo: cabeza entre y=46 y y=62, ojos en (67,94) y (121,94), pico en (94,112), alas en x=28 y x=160.
const T = '#2A1533';
const L = `stroke="${T}" stroke-linejoin="round" stroke-linecap="round"`;
const p = (d, f = 'none', w = 4) => `<path d="${d}" fill="${f}" ${L} stroke-width="${w}"/>`;
const s = (d, col, w = 4) => `<path d="${d}" fill="none" stroke="${col}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${w}"/>`;
const f = (d, col) => `<path d="${d}" fill="${col}"/>`;
const c = (x, y, r, col, w = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" ${w ? `${L} stroke-width="${w}"` : ''}/>`;
const o = (x, y, a, b, col, g = 0, w = 4) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${col}" ${w ? `${L} stroke-width="${w}"` : ''} ${g ? `transform="rotate(${g} ${x} ${y})"` : ''}/>`;
const q = (x, y, a, b, r, col, w = 4) => `<rect x="${x}" y="${y}" width="${a}" height="${b}" rx="${r}" fill="${col}" ${w ? `${L} stroke-width="${w}"` : ''}/>`;
const gira = (g, d, x = 94, y = 160) => `<g transform="rotate(${g} ${x} ${y})">${d}</g>`;
const pon = (x, y, d, k = 1, g = 0) => `<g transform="translate(${x} ${y}) rotate(${g}) scale(${k})">${d}</g>`;
const espejo = (d) => d + `<g transform="translate(188 0) scale(-1 1)">${d}</g>`;
const puntos = (l, r, col) => l.map(([x, y]) => c(x, y, r, col, 0)).join('');
const R = '#E63B24', A = '#FFCB1F', B = '#fff', N = '#3A2A45', V = '#5E9E3A', Z = '#3F6FD8', M = '#8E5A2B', G = '#C9CED6', O = '#E5A91A', K = '#FF7FB0', C = '#FFF1D6';

// ── cabeza ──
const toque = (col = B) => p('M66 50c-19 2-27-22-9-30 2-16 27-20 36-8 10-13 36-8 37 9 18 7 11 31-8 29l-3 17q-26 7-50 0z', col) + s('M68 56q28 7 53 0', T, 3.5);
const papel = (raya = R) => p('M58 57l8-31h56l8 31q-36 9-72 0z', B) + s('M61 47q33 8 66 0', raya, 5);
const panuelo = (col) => p('M140 52l22-10-4 14 12 8-24 2z', col) + p('M38 66c6-36 106-36 112 0q-56-22-112 0z', col) + puntos([[62, 52], [80, 46], [98, 50], [114, 44], [130, 54]], 3.4, B);
const banda = (col, extra = '') => p('M34 68q60-32 120 0l-1-13q-59-31-118 0z', col) + extra;
const copa = (col = N, cinta = R) => p('M66 52l-4-48q32-9 64 0l-4 48z', col) + f('M65 38q29 7 58 0l-1 10q-28 7-56 0z', cinta) + o(94, 53, 48, 8, col);
const fedora = (col, cinta) => p('M61 52c1-32 12-42 24-34 5 4 13 4 18 0 12-8 23 2 24 34z', col) + f('M61 41q33 9 66 0l1 10q-34 8-68 0z', cinta) + o(94, 54, 56, 8, col);
const vaquero = (col, cinta) => p('M62 54c-2-34 6-46 17-46 7 0 10 7 15 7s8-7 15-7c11 0 19 12 17 46z', col) + p('M20 32c10 20 36 20 74 20s64 0 74-20c8 28-26 34-74 34S12 60 20 32z', col) + s('M62 47q32 7 64 0', cinta, 6);
const mexicano = (col, borde) => o(94, 50, 86, 15, col) + s('M16 51q78 24 156 0', borde, 4) + p('M66 48c2-34 12-50 28-50s26 16 28 50q-28 8-56 0z', col) + s('M69 38l8-8 8 8 9-8 9 8 8-8 8 8', borde, 4);
const lana = (col, vuelta = col, bola = '') => p('M46 58c-2-38 24-50 48-50s50 12 48 50z', col) + bola + q(40, 46, 108, 17, 8, vuelta) + s('M58 50v9M76 50v9M94 50v9M112 50v9M130 50v9', 'rgba(42,21,51,.28)', 3);
const gorra = (col, vis = col, lado = 1) => (lado < 0 ? '<g transform="translate(188 0) scale(-1 1)">' : '<g>') + p('M48 58c-2-34 22-46 46-46s48 12 46 46q-46-14-92 0z', col) + p('M118 50c30-6 52 2 58 14-22 6-42 2-62-2z', vis) + c(94, 13, 4, vis, 3) + '</g>';
const boina = (col, rabo = true) => p('M42 54C30 38 58 22 98 22s58 16 44 32q-50-12-100 0z', col) + (rabo ? s('M96 23l3-11', T, 6) : '');
const corona = p('M58 56l-6-40 23 17L94 6l19 27 23-17-6 40q-36 9-72 0z', A) + c(94, 41, 6, R, 3) + c(72, 45, 4, Z, 3) + c(116, 45, 4, Z, 3);
const tiara = p('M60 56l-3-18 16 7 7-17 14 13 14-13 7 17 16-7-3 18q-34-10-68 0z', '#E8F1FF') + c(94, 40, 4.5, K, 3);
const cresta = (col) => p('M62 54c-10-20-6-36 0-46 4 10 10 9 13-4 5 11 10 10 15-6h8c5 16 10 17 15 6 3 13 9 14 13 4 6 10 10 26 0 46q-32-12-64 0z', col) + s('M78 44l-3-18M94 42V18M110 44l3-18', 'rgba(255,255,255,.55)', 4);
const tupe = (col) => p('M44 66C28 34 54 6 92 12c34-10 62 14 48 40-8-10-20-12-32-6-20 10-44 0-64 20z', col) + s('M60 40c10-14 28-16 44-12', 'rgba(255,255,255,.45)', 4);
const vikingo = espejo(p('M50 46C26 44 14 26 20 2c8 16 22 20 38 22z', C)) + p('M46 60c-2-36 22-48 48-48s50 12 48 48q-48-14-96 0z', G) + s('M94 13v36', T, 4) + puntos([[62, 48], [78, 45], [110, 45], [126, 48]], 3.5, T);
const cono = (a, b) => p('M64 55L94-8l30 63q-30 8-60 0z', a) + s('M74 36l28-10M69 49l40-14M84 14l12-4', b, 5) + c(94, -8, 9, b);
const pirata = p('M26 60C36 16 66 24 94 4c28 20 58 12 68 56q-68-26-136 0z', N) + c(94, 32, 9, B, 0) + q(89, 37, 10, 8, 2, B, 0) + puntos([[90.5, 32], [97.5, 32]], 2.4, T) + s('M78 46l32 8M110 46l-32 8', B, 4);
const mago = p('M60 54c14-20 22-44 46-70 2 16 12 18 6 28 8 14 12 28 18 42z', '#4B3BA8') + o(94, 55, 54, 8, '#4B3BA8') + pon(94, 32, f('M0-9l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z', A)) + puntos([[80, 45], [112, 42]], 3, A);
const cascos = (col) => s('M33 92C30 26 158 26 155 92', T, 13) + s('M33 92C30 26 158 26 155 92', col, 6) + espejo(q(16, 78, 26, 42, 12, col));
const flor = (x, y, r, col, cen = A) => [0, 72, 144, 216, 288].map((g) => `<g transform="rotate(${g} ${x} ${y})">${o(x, y - r * .8, r * .55, r * .72, col, 0, 3)}</g>`).join('') + c(x, y, r * .45, cen, 3);
const pluma = (x, y, h, col, g) => `<g transform="rotate(${g} ${x} ${y})">${p(`M${x} ${y}c-${h * .22}-${h * .4} -${h * .2}-${h * .85} 0-${h} ${h * .2} ${h * .15} ${h * .22} ${h * .6} 0 ${h}z`, col, 3.5)}${s(`M${x} ${y}v-${h * .75}`, 'rgba(42,21,51,.35)', 2.5)}</g>`;
const mono = (col) => c(94, 26, 19, col) + p('M40 68c6-38 102-38 108 0-26-22-82-22-108 0z', col) + s('M82 22q10-10 22 2', 'rgba(255,255,255,.4)', 3.5);
const melena = (col) => p('M94 40c-54 0-78 26-76 66 2 28-10 50-6 78 14 6 30 2 38-8l88 0c8 10 24 14 38 8 4-28-8-50-6-78 2-40-22-66-76-66z', col);
const flequillo = (col) => p('M30 84C26 48 58 36 94 36s68 12 64 48C148 62 124 56 98 58l-4-10-4 10C64 56 40 62 30 84z', col);
const afro = (col) => c(94, 62, 68, col) + c(34, 88, 26, col, 0) + c(154, 88, 26, col, 0);
const trenzas = (col, lazo) => espejo([0, 1, 2, 3].map((i) => o(25, 104 + i * 17, 11, 10, col)).join('') + q(16, 164, 18, 8, 4, lazo) + p('M18 172l-4 14h22l-4-14z', col));
const peluca = espejo(c(30, 82, 14, '#F4F0F7') + c(26, 104, 14, '#F4F0F7') + c(30, 126, 13, '#F4F0F7')) + p('M34 72C34 30 62 18 94 18s60 12 60 54c-30-20-90-20-120 0z', '#F4F0F7') + s('M58 48q14-14 26-2M104 46q14-12 26 2M82 32q12-10 24 0', '#C9BBD6', 4);

// Sombreros comestibles
const comida = {
  tomate: o(94, 36, 42, 27, R) + p('M94 14l-20 2 12 6-6 12 14-8 14 8-6-12 12-6z', V, 3.5) + s('M94 14l3-12', V, 6) + s('M62 34q2-8 8-11', 'rgba(255,255,255,.6)', 5),
  fresa: p('M52 50c-4-28 26-56 42-56s46 28 42 56q-42 12-84 0z', R) + puntos([[80, 20], [102, 14], [92, 32], [70, 36], [114, 32], [82, 46], [106, 46]], 3, A) + p('M44 54l14-8 10 10 12-12 14 12 14-12 12 12 10-10 14 8q-50 18-100 0z', V, 3.5),
  pina: ['-34', '34', '-16', '16', '0'].map((g) => pluma(94, 12, 36, V, g)).join('') + o(94, 32, 32, 27, A) + s('M70 18l42 36M66 34l28 24M84 8l40 34M118 18L76 54M122 34L94 58M104 8L64 42', '#C98A08', 3) + o(94, 32, 32, 27, 'none'),
  limon: p('M42 56c0-34 24-50 52-50s52 16 52 50z', '#F7E04B') + p('M52 56c0-26 20-40 42-40s42 14 42 40z', '#FFF9D2', 3) + s('M94 54V22M94 54L70 28M94 54l24-26M94 54l-34-12M94 54l34-12', '#E9C81F', 4),
  sandia: p('M38 54h112L94-8z', '#F2543D') + p('M38 54h112l4 10H34z', V) + s('M42 53h104', '#E8F6C8', 5) + puntos([[94, 14], [84, 30], [104, 30], [74, 43], [94, 43], [114, 43]], 3.4, T),
  aguacate: p('M94-10c18 0 20 20 28 34 10 18 4 36-28 36S56 42 66 24C74 10 76-10 94-10z', '#4F7F2A') + f('M94 0c12 0 13 16 20 28 7 14 2 26-20 26S67 42 74 28C81 16 82 0 94 0z', '#DDE88A') + c(94, 36, 11, M, 3.5),
  huevo: p('M36 58c-10-14 8-20 16-26 10-10 24-20 44-18 18-6 36 2 42 14 14 4 26 16 14 28-6 12-18 2-26 6-12 8-20-2-32 0-12 6-22 2-30-2-10 4-20 6-28-2z', B) + o(96, 34, 21, 16, '#FFB21A') + s('M84 30q5-7 13-7', 'rgba(255,255,255,.8)', 4),
  seta: p('M76 44h36l4 14H72z', C) + p('M34 46C36 12 64-2 94-2s58 14 60 48q-60 14-120 0z', R) + puntos([[94, 14], [64, 24], [124, 24], [80, 38], [110, 38]], 6.5, B),
  berenjena: p('M52 56c-6-26 14-44 34-46 14-2 22-8 28-6 8 4 4 12 8 20 10 16 8 26 2 32q-36 10-72 0z', '#5B2E87') + p('M96 12c4-10 14-16 28-12l-4 8 6 10-10-2-6 10z', V, 3.5) + s('M62 42q2-14 14-18', 'rgba(255,255,255,.5)', 5),
  gamba: p('M42 52c-4-30 24-54 56-50 28 4 46 22 40 44-4 14-18 12-26 8 6-4 10-10 6-18-8-14-38-10-42 6-4 12-14 16-34 10z', '#FF8C69') + s('M64 14l12 18M88 4l4 20M114 8l-6 20M132 26l-16 8', T, 3.5) + s('M44 50C30 46 22 34 18 18M50 44c-10-6-16-16-18-30', R, 3.5) + c(56, 40, 3.5, T, 0),
  queso: p('M40 56l84-52c14 8 22 24 24 52z', A) + p('M40 56h108v8H40z', '#F2A81C') + puntos([[118, 26], [100, 42], [128, 44], [76, 47]], 0, A) + c(118, 25, 7, '#F2A81C', 3) + c(98, 42, 6, '#F2A81C', 3) + c(130, 43, 5, '#F2A81C', 3),
  guindilla: p('M58 56c0-22 18-24 32-32C106 14 118 6 128-10c10 26-2 62-34 68q-20 4-36-2z', R) + p('M48 60c4-16 18-18 30-12 4 6 2 12-2 14z', V) + s('M52 56l-16-6', V, 7) + s('M100 40c10-6 18-16 22-28', 'rgba(255,255,255,.5)', 4),
  hamburguesa: p('M42 34C42 8 68 0 94 0s52 8 52 34z', '#E09A3E') + p('M38 34q14 12 28 0 14 12 28 0 14 12 28 0 14 12 28 0v8H38z', '#8DC63F', 3) + q(42, 40, 104, 11, 5, '#7A3E1D') + q(40, 50, 108, 12, 6, '#E09A3E') + puntos([[72, 14], [92, 9], [112, 14], [82, 24], [104, 24]], 2.8, C),
  donut: o(94, 38, 54, 21, '#E0A45A') + p('M42 34c4-14 24-20 52-20s48 6 52 20c2 8-8 6-12 12-6 8-14-2-20 2-8 6-16 4-22 0-8-2-14 6-22 2-6-6-12 0-20-4-6-4-10-6-8-12z', K, 3.5) + o(94, 30, 16, 6, '#B87A34', 0, 3.5) + s('M62 26l6-4M58 38l7 2M78 42l5-5M108 40l7 3M124 26l6 4M128 38l-6 3M112 20l6 2', B, 4),
  magdalena: p('M54 34h80l-9 26H63z', '#6FC3DF') + s('M72 38l3 18M88 38l1 20M104 38l-1 20M118 38l-4 18', T, 3) + p('M46 36c-6-14 8-18 12-20 4-14 20-12 24-10 6-14 24-12 28 0 10-2 20 2 20 12 10 2 16 10 10 18q-46 12-94 0z', '#FFC2D8') + c(94, -4, 9, R),
  taco: p('M34 58C36 18 62 2 94 2s58 16 60 56z', '#F2BC4A') + p('M40 34q-8-12 4-14 2-12 14-8 6-12 18-6 8-10 18-2 12-8 18 2 12-4 16 6 12-2 10 10 12 4 4 14C138 16 120 10 94 10S50 18 40 34z', '#8DC63F', 3) + puntos([[60, 18], [88, 6], [120, 13]], 5, R) + puntos([[66, 40], [92, 32], [118, 42], [80, 50], [108, 52]], 2.6, '#C98A08'),
  pasta: p('M42 34c-4-24 22-36 52-34 30-4 58 8 52 34z', '#F6D36B') + s('M54 32c2-18 22-24 36-14s4 20-8 14 6-26 24-20 24 14 24 20M62 14q14-12 30-8M100 6q20 0 30 14', '#C98A08', 3.5) + c(80, 6, 9, '#8A3B1C') + c(106, 4, 9, '#8A3B1C') + p('M36 34h116c-2 18-20 28-58 28S38 52 36 34z', B) + s('M48 44q46 12 92 0', Z, 5),
  sushi: q(48, 26, 92, 32, 14, B) + p('M42 30C44 6 66 2 94 2s54 4 54 28c-20 8-88 8-106 0z', '#FF8C5A') + s('M66 10l-6 18M88 5l-4 24M110 5l-2 24M130 12l-2 16', C, 4) + p('M84 2h20v56H84z', '#2F3B2E', 3.5),
};

// ── cara ──
const gafas = (col, cristal = 'rgba(255,255,255,.18)', w = 5) => `<g fill="${cristal}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"><circle cx="67" cy="95" r="26"/><circle cx="121" cy="95" r="26"/></g>`;
const oscuras = (col = '#1C1026') => p('M36 82h58l-3 24c-4 14-44 14-50-2zM94 82h58l-5 22c-6 16-46 16-50 2z', col) + s('M50 90l12 10M108 90l12 10', 'rgba(255,255,255,.55)', 4);
const estrellas = (col) => [67, 121].map((x) => pon(x, 95, p('M0-32l9 18 20 3-14 14 4 20-19-9-19 9 4-20-14-14 20-3z', col, 4) + s('M-9-4l9-9', 'rgba(255,255,255,.7)', 4))).join('') + s('M88 92h12', T, 5);
const corazones = [67, 121].map((x) => pon(x, 95, p('M0 26C-40 0-24-30 0-12 24-30 40 0 0 26z', K) + s('M-14-8q2-7 8-7', B, 4))).join('');
const bigote = (col) => p('M94 126c-10-8-26-4-40 6 12 8 32 8 40 0 8 8 28 8 40 0-14-10-30-14-40-6z', col, 3.5);
const bigotillo = s('M90 130c-12 6-24 2-30-8M98 130c12 6 24 2 30-8', T, 5);
const barba = (col) => p('M48 122c4 34 22 48 46 48s42-14 46-48c-10 10-26 8-34 4l-12 8-12-8c-8 4-24 6-34-4z', col);
const parche = s('M34 66l118 24', T, 5) + p('M40 78l56 10c2 24-12 34-28 32S40 104 40 78z', '#1C1026');
const rayo = p('M126 56l-24 38 14 2-12 34 34-44-15-3 13-27z', R, 3.5) + s('M112 92l12 3', Z, 5);
const pestanas = s('M44 80l-9-7M40 90l-11-3M144 80l9-7M148 90l11-3', T, 5);
const mofletes = (col = '#FF9DB8') => c(44, 120, 8, col, 0) + c(144, 120, 8, col, 0);

// ── cuerpo y cuello ──
const pajarita = (col) => p('M94 140l-26-13v26zM94 140l26-13v26z', col) + q(88, 133, 12, 14, 4, col);
const corbata = (col) => p('M86 128h16l-3 10 8 32-13 14-13-14 8-32z', col);
const bufanda = (col, raya) => p('M44 126q50 26 100 0l2 15q-52 26-104 0z', col) + p('M118 142l20-4 6 38-20 4z', col) + s('M60 134l-2 14M80 140l-1 14M128 166l14-3', raya, 5);
const collar = (col) => s('M52 128q42 48 84 0', T, 10) + s('M52 128q42 48 84 0', col, 5);
const cadena = collar(A) + c(94, 158, 15, A) + pon(94, 158, p('M-5 6V-7l10-2v11', 'none', 3) + c(-7, 6, 3, T, 0) + c(3, 3, 3, T, 0));
const chaqueta = (col, vuelta) => espejo(p('M40 124c-10 40 4 74 38 79L88 150 62 122z', col) + p('M62 122l26 30-24 6-14-26z', vuelta, 3.5));
const frac = chaqueta(N, '#5A4668') + p('M72 126h44l-22 40z', B, 3) + pajarita(B);
const delantal = (col, dibujo = '') => s('M58 126l8 20M130 126l-8 20', col, 6) + p('M62 144h64c12 22 8 44-6 54q-26 10-52 0c-14-10-18-32-6-54z', col) + dibujo;
const tutu = (col) => p('M30 172c-22 2-26 16-14 22 6 10 20 4 26 8 10 8 20 0 28 4 12 6 20 2 24 0 6 2 14 6 26 0 8-4 18 4 28-4 6-4 20 2 26-8 12-6 8-20-14-22-36-10-94-10-130 0z', col) + s('M50 176l-10 20M76 173l-6 26M112 173l6 26M138 176l10 20', 'rgba(255,255,255,.75)', 4);
const volantes = (col, lunar) => p('M44 160q50-16 100 0c10 10 18 24 20 40-14 8-22-4-34 2-12 8-24-2-36 2-12-4-24 6-36-2-12-6-20 6-34-2 2-16 10-30 20-40z', col) + s('M36 182q58-20 116 0', 'rgba(255,255,255,.8)', 4) + puntos([[64, 168], [94, 162], [124, 168], [50, 192], [78, 188], [110, 188], [138, 192]], 4, lunar);
const capa = (col) => p('M50 118C6 130-4 176 4 206c50 8 130 8 180 0 8-30-2-76-46-88z', col);
const camisa = (a, b) => p('M42 128c-8 40 8 76 52 76s60-36 52-76q-52 24-104 0z', a) + s('M70 138v60M94 142v60M118 138v60M46 158q48 14 96 0M50 180q44 12 88 0', b, 5) + p('M42 128c-8 40 8 76 52 76s60-36 52-76q-52 24-104 0z');
const marinera = p('M42 130c-8 40 8 74 52 74s60-34 52-74q-52 22-104 0z', B) + s('M42 150q52 20 104 0M42 168q52 20 104 0M50 186q44 16 88 0', Z, 6) + p('M42 130c-8 40 8 74 52 74s60-34 52-74q-52 22-104 0z');
const banda2 = (col) => p('M52 124l84 66-8 10L42 136z', col);

// ── en las alas (el objeto se dibuja centrado en 0,0) ──
const der = (d, k = 1, g = 0) => pon(162, 156, d, k, g);
const izq = (d, k = 1, g = 0) => pon(27, 156, d, k, g);
const cuchara = p('M-4 40V-8h8v48z', M) + o(0, -22, 12, 17, M);
const varillas = q(-4, 4, 8, 36, 4, G) + p('M0 6C-22-14-14-42 0-42S22-14 0 6z', 'none', 4) + p('M0 6C-8-14-6-42 0-42S8-14 0 6z', 'none', 3);
const pinzas = s('M-8-36C-14-10-4 16 0 40 4 16 14-10 8-36', T, 9) + s('M-8-36C-14-10-4 16 0 40 4 16 14-10 8-36', G, 4);
const pizza = p('M-26-20h52L0 40z', '#FFD25E') + p('M-30-28q30-12 60 0v10q-30-10-60 0z', '#D98A35') + puntos([[-8, -6], [10, -4], [0, 14]], 5.5, R) + puntos([[2, -12], [6, 8]], 2.5, V);
const barra = gira(28, o(0, 0, 12, 46, '#E3A04A') + s('M-7-26l14 6M-8-8l16 6M-8 10l16 6', C, 4), 0, 0);
const rodillo = gira(35, q(-4, -46, 8, 92, 4, '#B9793A') + q(-11, -28, 22, 56, 7, '#E9BE83'), 0, 0);
const bandeja = o(0, 6, 34, 6, G) + p('M-26 2C-26-32 26-32 26 2z', '#E9EDF2') + c(0, -27, 4.5, G, 3.5) + s('M-14-6q2-12 12-14', B, 4);
const vino = p('M-15-36h30C17-10 8-2 0-2S-17-10-15-36z', '#F3F7FB') + f('M-13-24h26C12-10 6-5 0-5s-12-5-13-19z', '#8E1B3A') + s('M0-2v30M-12 30h24', T, 4.5);
const helado = p('M-14-4h28L0 40z', '#E5A65B') + s('M-9 4l14 16M9 4L-5 20', '#B9793A', 3) + c(-8, -14, 12, K) + c(9, -14, 12, '#BDE7D0') + c(0, -28, 12, C) + c(0, -41, 4, R, 3);
const taza = s('M18-8c18-4 18 20 0 18', T, 9) + s('M18-8c18-4 18 20 0 18', B, 3) + p('M-20-14h40c0 26-6 36-20 36s-20-10-20-36z', B) + f('M-15-10h30l-1 6h-28z', M) + s('M-8-24q-5-6 0-12t0-10M6-24q-5-6 0-12t0-10', '#B9A9C4', 4);
const coctelera = p('M-14-14h28l-4 48h-20z', G) + p('M-14-14c0-12 6-16 8-18h12c2 2 8 6 8 18z', '#E9EDF2') + q(-6, -42, 12, 10, 3, G) + s('M-6-4l2 28', B, 4);
const copaCoctel = p('M-24-28h48L0 2z', '#FFB3A0') + s('M0 2v26M-12 30h24', T, 4.5) + c(12, -30, 5, R, 3) + s('M-22-40l14 26', V, 4);
const micro = p('M-5-8h10l-2 48h-6z', N) + c(0, -20, 15, G) + s('M-10-26l18 14M-12-16l12 10M-4-32l14 12', '#8D95A3', 2.5);
const batuta = s('M-10 24L22-44', T, 7) + s('M-10 24L22-44', B, 3) + o(-11, 26, 6, 8, M, 25);
const maraca = p('M-3-2h6v42h-6z', M) + o(0, -20, 15, 20, R) + s('M-13-22h26M-12-14h24', A, 4);
const pandereta = c(0, 0, 27, C) + s('M-27 0a27 27 0 1 0 54 0a27 27 0 1 0-54 0', R, 5) + c(0, 0, 30, 'none') + [0, 60, 120, 180, 240, 300].map((g) => gira(g, o(0, -29, 6, 4, A, 0, 3), 0, 0)).join('');
const abanico = p('M0 26L-38-10C-24-36 24-36 38-10z', R) + s('M0 26l-24-46M0 26V-28M0 26l24-46M0 26l-34-32M0 26l34-32', T, 2.5) + s('M-33-9C-20-28 20-28 33-9', A, 4);
const baston = s('M0 44V-34q0-10 11-10t11 10', T, 9) + s('M0 44V-34q0-10 11-10t11 10', B, 4);
const rosa = s('M0 38V-10M0 16q12-2 14-12', V, 5) + c(0, -20, 13, R) + s('M-6-22q6-8 12 0t-10 8', '#8E1B1B', 3);
const bola = s('M0-52v24', T, 3) + c(0, 0, 27, '#D7E3F4') + s('M-26-6q26 12 52 0M-24 10q24 12 48 0M-20-18q20 8 40 0M0-27v54M-14-24q-10 24 0 47M14-24q10 24 0 47', '#8CA0C8', 2.5) + puntos([[-8, -8], [10, 2], [-2, 14]], 4, B) + c(0, 0, 27, 'none');
const trompeta = p('M-44-5h54c12 0 18-8 24-16v42c-6-8-12-16-24-16h-54z', A) + q(-16, 5, 24, 14, 6, 'none') + s('M-10-6v-10M0-6v-10M10-6v-10', T, 5);
const saxo = s('M-22-44c14-4 16 6 16 18v34c0 20 26 20 26 0V-4', T, 19) + s('M-22-44c14-4 16 6 16 18v34c0 20 26 20 26 0V-4', A, 11) + p('M8-8c4-6 26-8 30-2L30 6H12z', A) + puntos([[-6, -20], [-6, -8], [-6, 4]], 3.2, T);
const guitarra = (tapa, mastil = M, forma = 'e') => gira(-30, q(92, 156, 84, 10, 3, mastil) + s('M108 157v8M122 157v8M136 157v8M150 157v8', C, 2) + p('M174 152l20-3 2 17-22 3z', tapa)
  + ({ e: p('M100 150c-10-2-14-12-26-12-8 0-8 8-16 8-14 0-24 6-24 17s10 17 24 17c8 0 8 8 18 8 14 0 14-12 26-14z', tapa) + q(56, 152, 8, 18, 2, B, 2.5) + q(74, 152, 8, 18, 2, B, 2.5),
    v: p('M104 161L42 128l16 33-16 33z', tapa) + q(66, 153, 8, 16, 2, B, 2.5),
    a: p('M100 146c-12-8-22 2-30 0-20-6-36 2-36 15s16 21 36 15c8-2 18 8 30 0z', tapa) + c(82, 161, 8, T, 0) + q(50, 153, 5, 16, 2, M, 2.5),
    b: c(70, 161, 25, tapa) + c(70, 161, 18, C, 3) + q(54, 155, 5, 12, 2, M, 2.5) })[forma] + s('M54 159h122M54 163h122', 'rgba(255,255,255,.8)', 1.4));
const violin = gira(-24, q(98, 144, 52, 7, 3, T) + c(154, 147, 6, M) + p('M100 134c-10-6-14 4-20 3-8-1-10-8-20-5-14 4-14 27 0 31 10 3 12-4 20-5 6-1 10 9 20 3 8-6 8-21 0-27z', '#B5561F') + s('M70 140v15M88 140v15', T, 2.5) + s('M60 147h90', C, 2)) + s('M58 190L140 112', T, 6) + s('M58 190L140 112', C, 2.5);
const chelo = p('M94 134c-12 0-20 6-19 16 1 7 7 8 5 14-2 7-13 8-13 21 0 14 12 20 27 20s27-6 27-20c0-13-11-14-13-21-2-6 4-7 5-14 1-10-7-16-19-16z', '#A8501E') + q(90, 112, 8, 62, 3, T) + s('M80 168q-6 8 0 16M108 168q6 8 0 16', T, 3) + s('M94 118v76', C, 2) + s('M54 178l92-12', T, 6) + s('M54 178l92-12', C, 2.5);
const teclado = q(26, 160, 136, 38, 6, N) + q(32, 170, 124, 24, 2, B, 3) + s('M48 172v21M63 172v21M79 172v21M94 172v21M110 172v21M125 172v21M141 172v21', T, 2) + [48, 63, 94, 110, 125].map((x) => q(x - 4, 170, 8, 13, 1, T, 0)).join('');
const flauta = gira(10, q(82, 124, 100, 9, 4, '#E4E9F0') + puntos([[118, 128.5], [130, 128.5], [142, 128.5], [154, 128.5]], 2.8, T), 94, 124);
const arpa = pon(150, 146, p('M-22 52C-34 10-26-40-10-48c6 14 26 18 40 12 8 8 2 16-4 18C18-4 0 34-8 54z', 'none', 12) + s('M-22 52C-34 10-26-40-10-48c6 14 26 18 40 12 8 8 2 16-4 18C18-4 0 34-8 54z', A, 6) + s('M-14 38V-32M-6 40V-28M2 28V-26M10 10V-24M18-4V-22', B, 2));
const acordeon = p('M62 150h64l6 46H56z', B) + s('M70 152l-3 42M80 152l-2 42M90 152l-1 42M100 152l1 42M110 152l2 42M119 152l3 42', R, 4) + p('M62 150h64l6 46H56z') + espejo(p('M34 146l28 2v50l-32-4z', R) + puntos([[42, 158], [42, 170], [42, 182], [52, 159], [52, 171], [52, 183]], 3, C));
const tambor = p('M44 162h100v32q-50 18-100 0z', R) + s('M50 166l14 30M78 170l-14 28M78 170l16 32M110 170l-16 32M110 170l14 28M138 166l-14 30', A, 3.5) + o(94, 162, 50, 11, C) + s('M26 128l44 32M162 128l-44 32', T, 9) + s('M26 128l44 32M162 128l-44 32', '#E9BE83', 4) + c(72, 161, 5, '#E9BE83', 3) + c(116, 161, 5, '#E9BE83', 3);
const platos = q(22, 164, 144, 34, 7, N) + espejo(o(56, 180, 25, 12, '#1C1026') + o(56, 180, 9, 4.5, R, 0, 3)) + q(88, 170, 12, 22, 2, G, 3) + s('M94 174v12', T, 3);
const gaita = p('M60 150c22-14 60-8 66 16 4 18-14 28-36 26-26-2-46-28-30-42z', '#B5312B') + s('M66 146q20 26 58 24M84 142q6 32 0 48M106 146q2 24-6 44', V, 3.5) + gira(-18, q(100, 88, 8, 64, 3, M) + q(97, 84, 14, 10, 3, C), 104, 150) + gira(4, q(124, 92, 8, 64, 3, M) + q(121, 88, 14, 10, 3, C), 128, 156) + s('M62 150L88 122', T, 8) + s('M62 150L88 122', M, 3) + gira(20, q(70, 184, 8, 26, 3, M), 74, 184);
const castanuela = c(-7, 0, 12, M) + c(8, 4, 12, '#6E3F1A') + s('M0-10q4-10 10-12', R, 4);
const libro = p('M0-20c-10-8-24-8-30-4v36c8-4 20-4 30 4 10-8 22-8 30-4v-36c-6-4-20-4-30 4z', B) + s('M0-20v36M-23-13h14M-23-4h14M9-13h14M9-4h14', T, 3);
const regalo = q(-22, -14, 44, 38, 4, Z) + s('M0-14v38M-22 2h44', A, 6) + p('M0-14c-18 2-20-18-8-16 6 2 8 10 8 16 0-6 2-14 8-16 12-2 10 18-8 16z', A, 3.5);
const globo = s('M0 48q-8-16 0-26', T, 3) + p('M0 18C-24 4-24-34 0-36 24-34 24 4 0 18z', R) + p('M-5 24l5-8 5 8z', R, 3) + s('M-11-14q0-10 8-13', 'rgba(255,255,255,.7)', 4);
const bocadillo = o(0, 0, 32, 13, '#E3A04A') + p('M-30 2q8 10 15 0 8 10 15 0 8 10 15 0 8 10 15 0v6q-30 16-60 0z', '#8DC63F', 3) + p('M-32 8q32 20 64 0-4 14-32 14T-32 8z', '#E3A04A', 3.5);
const brocheta = gira(24, s('M0-48v96', T, 5) + q(-11, -36, 22, 16, 5, R) + q(-11, -18, 22, 16, 5, '#7A3E1D') + q(-11, 0, 22, 16, 5, V) + q(-11, 18, 22, 14, 5, '#7A3E1D'), 0, 0);
const bate = gira(18, q(-6, -44, 12, 40, 4, '#E9EDF2') + s('M-2-38v28', B, 3) + q(-5, -6, 10, 34, 4, T, 3), 0, 0);

// ── el catálogo ──
// [clave, nombre, piezas, plumas de serie]
export const CATEGORIAS = [
  ['cocina', 'En la cocina', [
    ['chef', 'Chef', { cabeza: toque() }, 0], ['pastelero', 'Repostero', { cabeza: toque('#FFC2D8'), mano: der(varillas), cara: mofletes() }, 2], ['parrilla', 'Parrillero', { cuerpo: delantal(N, pon(94, 172, p('M0 16c-16 0-16-16-6-24 0 6 4 6 4 2 0-8 2-10 6-14 0 10 12 14 10 24-2 8-8 12-14 12z', '#FF9B21', 3))), cabeza: panuelo(R), mano: der(pinzas) }, 7],
    ['pizzero', 'Pizzero', { cabeza: papel(V), cara: bigote(M), mano: der(pizza) }, 4], ['sushi', 'Maestro de sushi', { cabeza: banda(B, c(94, 46, 8, R, 0)), mano: der(bate) }, 9], ['panadero', 'Panadero', { cabeza: papel('#E3A04A'), cuerpo: delantal(C), mano: der(barra) }, 10],
    ['camarero', 'Camarero', { cuerpo: chaqueta(N, '#5A4668') + pajarita(R), mano: der(bandeja) }, 3], ['sumiller', 'Sumiller', { cuerpo: chaqueta('#6B1F3A', '#8E1B3A') + corbata(A), cara: gafas(T, undefined, 4), mano: der(vino) }, 5], ['abuela', 'La receta de la abuela', { cabeza: mono('#D9D3DF'), cara: gafas(R, undefined, 4) + mofletes(), cuerpo: delantal('#BDE0F2', flor(94, 172, 11, K)), mano: der(cuchara) }, 0],
    ['heladero', 'Heladero', { cabeza: gorra(B, K), mano: der(helado), cuerpo: pajarita(K) }, 1], ['barista', 'Barista', { cabeza: boina(M), cuerpo: delantal('#4A6B57'), mano: der(taza) }, 10], ['coctelero', 'Coctelero', { cuerpo: chaqueta('#2F8F83', '#1C5F57') + pajarita(A), mano: der(coctelera) + izq(copaCoctel, .85) }, 6],
    ['bocata', 'Rey del bocata', { cabeza: panuelo(A), mano: der(bocadillo, .95) }, 7], ['brochetas', 'De brochetas', { cabeza: vaquero('#D9A45A', R), mano: der(brocheta) }, 8], ['masas', 'Manos en la masa', { cabeza: toque(C), cuerpo: delantal(B), mano: der(rodillo) }, 11],
  ]],
  ['despensa', 'De la despensa', [
    ['tomate', 'Tomate'], ['fresa', 'Fresa'], ['pina', 'Piña'], ['limon', 'Limón'], ['sandia', 'Sandía'], ['aguacate', 'Aguacate'], ['huevo', 'Huevo frito'], ['seta', 'Seta'], ['berenjena', 'Berenjena'], ['gamba', 'Gamba'], ['queso', 'Queso'], ['guindilla', 'Guindilla'], ['hamburguesa', 'Hamburguesa'], ['donut', 'Dónut'], ['magdalena', 'Magdalena'], ['taco', 'Taco'], ['pasta', 'Espaguetis'], ['nigiri', 'Nigiri', 'sushi'],
  ].map(([k, n, d], i) => [k, n, { cabeza: comida[d || k] }, (i * 5 + 1) % 12])],
  ['rock', 'Rock y guitarras', [
    ['rockero', 'Rockero', { cabeza: cresta(R), cuerpo: chaqueta(N, '#5A4668'), mano: guitarra(R) }, 9], ['heavy', 'Heavy', { atras: melena(N), cabeza: flequillo(N), mano: guitarra('#1C1026', T, 'v') }, 7], ['punk', 'Punk', { cabeza: cresta('#7ED348'), cara: s('M100 124a5 5 0 1 0 6 4', G, 3.5), cuerpo: collar(N) + puntos([[64, 141], [78, 150], [94, 153], [110, 150], [124, 141]], 4, G) }, 2],
    ['glam', 'Glam', { cabeza: tupe('#FF7A3C'), cara: rayo, cuerpo: collar('#E8F1FF') }, 3], ['rockabilly', 'Rockabilly', { cabeza: tupe('#1C1026'), cuerpo: chaqueta('#1C1026', '#4B3B55'), mano: guitarra('#E3A04A', M, 'a') }, 0], ['grunge', 'Grunge', { atras: melena('#E9C46A'), cabeza: lana('#59636E'), cuerpo: camisa(R, '#7E1F18') }, 1],
    ['bateria', 'Batería', { cabeza: banda(A), mano: tambor }, 8], ['bajista', 'Bajista', { cabeza: fedora(N, Z), cara: oscuras(), mano: guitarra(Z) }, 4], ['indie', 'Indie', { cabeza: lana('#E0A021', '#A36F08'), cara: gafas(T), cuerpo: bufanda('#5B7F6B', C) }, 10],
    ['cantautor', 'Cantautor', { cara: barba('#7A4A24'), cabeza: boina('#59636E'), mano: guitarra('#D98A35', M, 'a') }, 1], ['solista', 'Solista', { atras: melena(R), cabeza: flequillo(R), cara: pestanas, mano: der(micro) }, 6], ['teclista', 'Teclista', { cara: estrellas(A), mano: teclado }, 5],
  ]],
  ['clasica', 'Música clásica', [
    ['director', 'Director de orquesta', { cuerpo: frac, cabeza: tupe('#D9D3DF'), mano: der(batuta) }, 0], ['violinista', 'Violinista', { cuerpo: chaqueta(N, '#5A4668'), mano: violin }, 1], ['chelista', 'Violonchelista', { cabeza: mono('#5A3A22'), cara: pestanas, mano: chelo }, 2],
    ['pianista', 'Pianista', { cuerpo: frac, mano: teclado }, 3], ['opera', 'Diva de ópera', { atras: '', cabeza: vikingo + trenzas(A, R), cara: pestanas + mofletes() }, 11], ['compositor', 'Compositor', { cabeza: peluca, cuerpo: chaqueta('#8E1B3A', A) + p('M80 128q14-6 28 0l-4 12 6 12-16 14-16-14 6-12z', B, 3.5), mano: der(pon(0, 0, pluma(0, 34, 72, B, 14))) }, 4],
    ['flautista', 'Flautista', { cabeza: tiara, mano: flauta }, 8], ['arpista', 'Arpista', { cabeza: s('M60 52q34-14 68 0', V, 7) + flor(72, 47, 9, K) + flor(94, 42, 10, B) + flor(116, 47, 9, A, R), mano: arpa }, 5], ['tenor', 'Tenor', { cuerpo: frac, cabeza: copa(), cara: bigotillo, mano: der(rosa) }, 7], ['coro', 'Del coro', { cuerpo: p('M42 126c-10 42 6 78 52 78s62-36 52-78q-52 26-104 0z', '#B5312B') + p('M48 128q46 26 92 0l4 16q-50 28-100 0z', B), mano: pon(94, 178, libro) }, 9],
  ]],
  ['baile', 'A bailar', [
    ['bailarina', 'Bailarina clásica', { cuerpo: tutu('#FFC2D8'), cabeza: mono('#5A3A22') + tiara, cara: pestanas + mofletes() }, 2], ['cisne', 'El lago de los cisnes', { cuerpo: tutu(B), cabeza: espejo(pluma(66, 56, 44, B, -46) + pluma(74, 52, 40, B, -20)) + corona.replaceAll(A, '#E8F1FF'), cara: pestanas }, 9], ['cisnenegro', 'Cisne negro', { cuerpo: tutu(N), cabeza: espejo(pluma(66, 56, 44, N, -46) + pluma(74, 52, 40, N, -20)) + tiara, cara: pestanas }, 7],
    ['principe', 'Primer bailarín', { cuerpo: chaqueta(Z, A) + collar(A), cabeza: tupe('#7A4A24') }, 11], ['flamenca', 'Flamenca', { cuerpo: volantes(R, B), atras: p('M56 52C54 14 70 4 94 4s40 10 38 48z', M), cabeza: mono('#1C1026') + flor(132, 52, 15, R), cara: pestanas, mano: der(abanico, .9) }, 0], ['bailaor', 'Bailaor', { cabeza: o(94, 52, 62, 9, N) + q(64, 22, 60, 28, 5, N) + s('M66 44h56', R, 6), cuerpo: chaqueta(N, R), mano: der(castanuela, 1.2) + izq(castanuela, 1.2) }, 10],
    ['tango', 'Tango', { cabeza: fedora('#59636E', T), cuerpo: chaqueta('#59636E', N) + corbata(R), mano: p('M58 130l72-6', 'none', 5) + pon(56, 131, rosa, .8, -95) }, 5], ['claque', 'Claqué', { cuerpo: frac, cabeza: copa(N, B), mano: der(baston) }, 3], ['disco', 'Fiebre disco', { atras: afro('#4A2A1A'), cabeza: banda(A), cara: estrellas(K), mano: der(bola, .9) }, 5],
    ['charleston', 'Charlestón', { cabeza: pluma(126, 52, 58, '#E8F1FF', 16) + banda(N, c(126, 50, 8, A)), cara: pestanas, cuerpo: collar(B) + collar(B).replaceAll('48', '72') }, 1], ['breakdance', 'Breakdance', { cabeza: gorra(R, Z, -1), cuerpo: cadena }, 8], ['salsa', 'Salsa', { cabeza: flor(130, 50, 16, '#FF9B21', R), cuerpo: volantes('#FF9B21', A), mano: der(maraca) + izq(maraca), cara: pestanas }, 6],
    ['verbena', 'De verbena', { cabeza: p('M42 56c-4-26 22-36 52-36s58 8 52 34q-52-12-104 2z', G) + s('M54 48l18-24M74 46l18-26M96 45l18-24M118 47l14-18', N, 4) + p('M44 58q50-14 100-3l-10 8q-44-6-84 2z', N), cuerpo: panuelo('') && p('M52 124q42 26 84 0l-34 24 6 26-14-10-14 10 6-26z', B) + flor(126, 158, 10, R, R) }, 4],
  ]],
  ['mundo', 'Ritmos del mundo', [
    ['jazz', 'Jazz', { cabeza: fedora('#3A2A45', A), cara: oscuras(), mano: pon(136, 160, saxo) }, 3], ['trompetista', 'Trompetista', { cabeza: boina(N), mano: pon(136, 122, trompeta) }, 4], ['blues', 'Blues', { cabeza: fedora('#2F4F8F', B), cara: oscuras('#22305A'), mano: guitarra('#2F4F8F', M, 'a') }, 10], ['reggae', 'Reggae', { atras: espejo([0, 1, 2, 3].map((i) => q(8 + i * 9, 74, 10, 84 - i * 8, 5, '#4A2A1A')).join('')), cabeza: lana(V, R) + s('M54 38q40-14 80 0', A, 9), cara: mofletes() }, 6],
    ['mariachi', 'Mariachi', { cabeza: mexicano(N, A), cara: bigote(N), cuerpo: pajarita(R), mano: guitarra('#D98A35', M, 'a') }, 0], ['country', 'Country', { cabeza: vaquero('#A8682F', T), cuerpo: camisa('#D9483A', '#8E1B1B'), mano: guitarra('#E9BE83', M, 'b') }, 8], ['samba', 'Samba', { atras: [-64, -44, -22, 0, 22, 44, 64].map((g, i) => pluma(94, 62, 86, [Z, V, A, R, A, V, Z][i], g)).join(''), cabeza: banda(A, c(94, 46, 7, R, 3)), cara: pestanas, cuerpo: collar(A) }, 2], ['rap', 'Rap', { cabeza: gorra(N, A), cuerpo: cadena, mano: der(micro) }, 9],
    ['dj', 'DJ', { cabeza: cascos(R), mano: platos }, 5], ['reggaeton', 'Reguetón', { cabeza: gorra(K, K, -1), cara: oscuras('#7A2BA0'), cuerpo: cadena }, 1], ['pop', 'Estrella del pop', { atras: melena(K), cabeza: flequillo(K), cara: corazones, mano: der(micro) }, 11], ['gaitero', 'Gaitero', { cabeza: boina(N), mano: gaita }, 1],
    ['tuno', 'Tuno', { atras: capa(N), cuerpo: banda2(R), cabeza: tupe('#3B2417'), cara: bigotillo, mano: der(pandereta, .9) }, 7], ['acordeon', 'Acordeonista', { cuerpo: marinera, cabeza: boina(R), mano: acordeon }, 3], ['tropical', 'Tropical', { cabeza: comida.pina, cara: oscuras('#1F6F66'), mano: der(maraca) + izq(maraca) }, 6],
  ]],
  ['fiesta', 'Los de la fiesta', [
    ['cumple', 'Cumpleañero', { cabeza: cono('#FF7FB0', A), mano: der(globo) }, 3], ['rey', 'Rey del menú', { atras: capa('#B5312B'), cabeza: corona }, 5], ['pirata', 'Pirata', { cabeza: pirata, cara: parche }, 1], ['mago', 'Mago de los fogones', { cabeza: mago, cara: barba('#F4F0F7'), mano: der(cuchara) }, 9],
    ['superheroe', 'Superhéroe', { atras: capa(R), cara: p('M34 84c10-14 44-12 60-2 16-10 50-12 60 2 4 24-10 40-32 38-16 0-22-14-28-18-6 4-12 18-28 18-22 2-36-14-32-38z', 'none', 9), cuerpo: pon(94, 160, p('M-20-16h40L0 20z', A) + p('M-3-10l-7 12h7l-3 11 12-15H0l5-8z', R, 2.5)) }, 3], ['regalon', 'El del regalo', { cabeza: s('M94 50V34', T, 4) + p('M94 44c-34 8-40-30-14-28 10 2 14 16 14 28 0-12 4-26 14-28 26-2 20 36-14 28z', R), mano: der(regalo) }, 8], ['friolero', 'Friolero', { cabeza: lana(Z, B, c(94, 4, 12, B)), cuerpo: bufanda(Z, B), cara: mofletes() }, 10], ['siesta', 'El de la sobremesa', { cabeza: p('M46 60C40 26 70 6 100 10c36 4 58 20 66 46l-20 2c-6-10-14-14-20-14l10 14q-44-14-90 2z', '#7FB2E5') + c(160, 62, 10, B) + q(42, 48, 98, 15, 7, B), mano: der(taza) }, 11],
    ['enamorado', 'Enamorado', { cara: corazones, cuerpo: pajarita(R), mano: der(rosa) }, 2], ['marinero', 'Marinero', { cuerpo: marinera, cabeza: p('M50 40h88l6 18q-50-12-100 0z', B) + p('M58 42c0-20 72-20 72 0z', B) + s('M50 50q44-10 88 0', Z, 5) }, 9],
  ]],
];
export const PLUMAJES = 12;
const TODOS = new Map(CATEGORIAS.flatMap(([, , l]) => l.map((x) => [x[0], { nombre: x[1], ...x[2], pluma: x[3] }])));
const LISTA = [...TODOS.keys()];
/** De «rockero-3» o «~semilla» al dibujo y su plumaje. Una semilla da siempre el mismo mochuelo. */
export function avatar(a) {
  const [k, n] = String(a || '').split('-');
  if (TODOS.has(k)) { const d = TODOS.get(k); return { clave: k, ...d, pluma: n >= 0 && n < PLUMAJES ? +n : d.pluma }; }
  let h = 2166136261; for (const x of String(a)) h = Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
  const c2 = LISTA[h % LISTA.length]; return { clave: c2, ...TODOS.get(c2), pluma: (h >>> 12) % PLUMAJES };
}
export const alAzar = () => `${LISTA[Math.floor(Math.random() * LISTA.length)]}-${Math.floor(Math.random() * PLUMAJES)}`;
