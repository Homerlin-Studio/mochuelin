// El recuerdo de la jornada: un resumen animado y un menú para imprimir. Todo se dibuja en lienzos,
// así lo que se ve es lo mismo que se descarga.
import { html, render } from '../vendor/preact-htm.js';
import { Mochuelin } from './mochuelin.js';
import { svg, dibujoDelPlato } from './dibujos.js';
import { clasificar } from './orden.js';
import { verFoto } from './api.js';
import { cargarFuentes } from './carta.js';

export const PREMIOS = [
  { id: 'maridaje', nombre: 'Mejor maridaje', nota: 'La canción que mejor le va a su plato', color: '#2F8F83' },
  { id: 'presentacion', nombre: 'Mejor presentación', nota: 'El que daba pena comerse', color: '#D9489A' },
  { id: 'loco', nombre: 'Plato más loco', nota: 'El que nadie se esperaba', color: '#7E57C2' },
];
const T = '#2A1533', TAU = Math.PI * 2;
const DENTRO = {
  maridaje: '<path d="M40 62V30L66 24V54" fill="none" stroke-width="6"/><ellipse cx="33" cy="62" rx="9" ry="7" fill="#fff"/><ellipse cx="59" cy="55" rx="9" ry="7" fill="#fff"/>',
  presentacion: '<path d="M28 56A22 24 0 0 1 72 56Z" fill="#fff"/><path d="M23 62H77" fill="none" stroke-width="6"/><circle cx="50" cy="28" r="4" fill="#fff"/>',
  loco: '<circle cx="38" cy="42" r="12" fill="#fff"/><circle cx="64" cy="42" r="9" fill="#fff"/><circle cx="41" cy="45" r="4" fill="#2A1533"/><circle cx="62" cy="39" r="4" fill="#2A1533"/><path d="M34 60Q42 52 48 61T64 60" fill="none" stroke-width="5"/>',
  uno: '<path d="M42 34L53 27V63M42 63H63" fill="none" stroke="#fff" stroke-width="8"/>',
  dos: '<path d="M38 37Q39 27 50 27Q61 27 61 37Q61 45 39 62H63" fill="none" stroke="#fff" stroke-width="8"/>',
  tres: '<path d="M39 30Q44 26 51 27Q61 28 60 36Q59 43 49 44Q62 45 62 54Q61 63 50 63Q42 63 38 58" fill="none" stroke="#fff" stroke-width="8"/>',
};
const PUESTOS = [, { id: 'uno', nombre: 'Primer puesto', color: '#C5281C' }, { id: 'dos', nombre: 'Segundo puesto', color: '#5B6478', borde: '#D3D9E4' }, { id: 'tres', nombre: 'Tercer puesto', color: '#A8431C', borde: '#E8A56C' }];
export const medalla = (id) => { const pu = PUESTOS.find((p) => p?.id === id); const c = (pu || PREMIOS.find((p) => p.id === id))?.color || '#E63B23';
  const picos = Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 36 : 42, a = i * TAU / 24; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(45 + r * Math.sin(a)).toFixed(1)}`; }).join('L');
  return `<svg viewBox="0 0 100 110" aria-hidden="true"><g stroke="${T}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M32 74L22 106L38 98L48 108L52 78Z" fill="${c}"/><path d="M68 74L78 106L62 98L52 108L48 78Z" fill="${c}"/><path d="M${picos}Z" fill="${pu?.borde || '#FFCB1F'}"/><circle cx="50" cy="45" r="30" fill="${c}"/>${DENTRO[id]}</g></svg>`; };

// ── de la jornada a lo que se dibuja ──
const cara = (c) => c.avatar || '~' + c.id;
/** Premios ya descubiertos: [{ premio, platos: [...] }]. */
export const ganados = (j) => PREMIOS.map((p) => ({ ...p, platos: (j.premios?.find((x) => x.id === p.id)?.ganan || []).map((id) => j.platos.find((q) => q.id === id)).filter(Boolean) })).filter((p) => p.platos.length);
export const conSonido = (j) => { const orden = [...clasificar(j.platos), ...j.platos]; return orden.filter((p, i) => p.cancion?.yt && orden.findIndex((q) => q.id === p.id) === i); };

const imagen = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const deSvg = (s, w, h) => imagen('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace(/^<svg/, `<svg width="${w}" height="${h}"${/xmlns=/.test(s) ? '' : ' xmlns="http://www.w3.org/2000/svg"'}`)));
export async function mochuelo(de, animo = 'feliz') { const d = document.createElement('div'); render(html`<${Mochuelin} de=${de} animo=${animo}/>`, d); d.firstElementChild.setAttribute('viewBox', '-14 -36 216 248'); return deSvg(new XMLSerializer().serializeToString(d.firstElementChild), 432, 496); } // con sitio para los sombreros altos

/** Reúne nombres, dibujos, fotos y mochuelos en un solo objeto listo para dibujar. */
export async function preparar(j, foto = null) {
  const podio = j.votaciones ? clasificar(j.platos) : [];
  const gente = await Promise.all(j.comensales.map(async (c) => ({ id: c.id, nombre: c.nombre, img: await mochuelo(cara(c)) })));
  const platos = await Promise.all(j.platos.map(async (p, i) => {
    const f = p.foto && await verFoto(j.codigo, p.foto).catch(() => null); const q = podio.find((x) => x.id === p.id);
    return { id: p.id, n: i + 1, tipo: p.tipo, titulo: p.titulo, cancion: p.cancion && [p.cancion.titulo, p.cancion.artista].filter(Boolean).join(', '), autor: gente.find((c) => c.id === p.autor) || null,
      media: q ? q.media : null, puesto: q ? q.puesto : null, foto: f ? await imagen(f) : null, dibujo: await deSvg(svg(dibujoDelPlato(p)), 400, 400) };
  }));
  const premios = await Promise.all(ganados(j).map(async (p) => ({ ...p, img: await deSvg(medalla(p.id), 400, 440), platos: p.platos.map((q) => platos.find((x) => x.id === q.id)) })));
  await cargarFuentes(['Shrikhand', 'Bricolage', 'Caveat']);
  return { nombre: j.nombre, fecha: j.fecha && new Date(j.fecha).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), gente, platos, premios,
    podio: podio.map((q) => platos.find((x) => x.id === q.id)), foto: foto ? await imagen(foto) : null, casa: await mochuelo('chef'), medallas: await Promise.all(PUESTOS.slice(1).map((p) => deSvg(medalla(p.id), 400, 440))) };
}

// ── pinceles ──
const entre = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const suave = (p) => 1 - (1 - p) ** 3;
const bote = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2);
const letra = (f, t) => `${f === 'Bricolage' ? 700 : 400} ${t}px "${f}", sans-serif`;
function partir(x, t, ancho) { const o = []; let l = ''; for (const p of t.split(/ +/)) { const n = l ? l + ' ' + p : p; if (l && x.measureText(n).width > ancho) { o.push(l); l = p; } else l = n; } if (l) o.push(l); return o; }
/** Texto centrado que encoge hasta caber en «lineas» renglones. Devuelve el alto que ocupa. */
function texto(x, t, cx, y, f, tam, color, { ancho = 900, lineas = 2, alto = 1.08, alin = 'center', borde } = {}) {
  let l; for (; ; tam -= 2) { x.font = letra(f, tam); l = partir(x, t, ancho); if (tam < 16 || (l.length <= lineas && l.every((r) => x.measureText(r).width <= ancho))) break; }
  x.textAlign = alin; x.textBaseline = 'middle'; x.lineJoin = 'round';
  l.forEach((r, i) => { const yy = y + tam * alto * (i + 0.5); if (borde) { x.strokeStyle = borde; x.lineWidth = tam * 0.16; x.strokeText(r, cx, yy); } x.fillStyle = color; x.fillText(r, cx, yy); });
  return l.length * tam * alto;
}
const en = (x, cx, cy, s, g, f) => { if (s <= 0.001) return; x.save(); x.translate(cx, cy); x.rotate(g); x.scale(s, s); f(); x.restore(); };
const circ = (x, a, b, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
const cubrir = (x, i, a, b, w, h, z = 1) => { const iw = i.naturalWidth || i.width, ih = i.naturalHeight || i.height; const e = Math.max(w / iw, h / ih) * z; const sw = w / e, sh = h / e; x.drawImage(i, (iw - sw) / 2, (ih - sh) / 2, sw, sh, a, b, w, h); };
export const buho = (x, i, cx, pie, alto) => i && x.drawImage(i, cx - alto * 0.509, pie - alto * 1.17, alto * 1.019, alto * 1.17);
function plato(x, p, cx, cy, r) {
  x.save(); x.shadowColor = 'rgba(42,21,51,.35)'; x.shadowBlur = r * 0.12; x.shadowOffsetY = r * 0.06; circ(x, cx, cy, r, '#fff'); x.restore();
  x.strokeStyle = '#E4D9E6'; x.lineWidth = r * 0.02; x.beginPath(); x.arc(cx, cy, r * 0.98, 0, TAU); x.stroke(); x.beginPath(); x.arc(cx, cy, r * 0.79, 0, TAU); x.stroke();
  x.save(); x.beginPath(); x.arc(cx, cy, r * 0.74, 0, TAU); x.clip(); x.fillStyle = '#FFE9A8'; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  if (p.foto) cubrir(x, p.foto, cx - r * 0.75, cy - r * 0.75, r * 1.5, r * 1.5); else if (p.dibujo) x.drawImage(p.dibujo, cx - r * 0.6, cy - r * 0.6, r * 1.2, r * 1.2); x.restore();
}
function vinilo(x, cx, cy, r, g, color) { en(x, cx, cy, 1, g, () => { circ(x, 0, 0, r, '#1B1020'); x.strokeStyle = '#3A2A42'; x.lineWidth = r * 0.012; for (let k = 0.45; k < 0.97; k += 0.07) { x.beginPath(); x.arc(0, 0, r * k, 0, TAU); x.stroke(); } x.fillStyle = 'rgba(255,255,255,.13)'; for (const a of [0.3, 0.3 + Math.PI]) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r * 0.95, a, a + 0.4); x.fill(); } circ(x, 0, 0, r * 0.36, color); circ(x, 0, 0, r * 0.05, '#1B1020'); }); }
const ESTRELLA = typeof Path2D === 'undefined' ? null : new Path2D('M50 7c4 0 6 3 8 7l8 17c1 2 2 3 5 3l18 3c8 1 10 7 5 12L81 62c-2 2-2 3-2 6l3 18c1 8-4 11-11 8L54 85c-3-1-5-1-8 0l-17 9c-7 3-12 0-11-8l3-18c0-3 0-4-2-6L6 49c-5-5-3-11 5-12l18-3c3 0 4-1 5-3l8-17c2-4 4-7 8-7z');
function estrellas(x, n, cx, cy, t, p = 1) { for (let i = 0; i < 5; i++) en(x, cx + (i - 2) * t * 1.12, cy, bote(entre(p, i * 0.12, i * 0.12 + 0.5)) * t / 100, 0, () => { x.translate(-50, -50); const ll = Math.max(0, Math.min(1, n - i)); x.fillStyle = '#D8CBD9'; x.fill(ESTRELLA); if (ll) { x.save(); x.beginPath(); x.rect(0, 0, 100 * ll, 100); x.clip(); x.fillStyle = '#FFCB1F'; x.fill(ESTRELLA); x.restore(); } x.strokeStyle = T; x.lineWidth = 6; x.stroke(ESTRELLA); }); }
function polaroid(x, foto, cx, cy, w, giro, pie, z = 1) {
  const iw = foto.naturalWidth || foto.width, ih = foto.naturalHeight || foto.height; const r = Math.max(0.75, Math.min(1.5, iw / ih)); const h = w / r; const m = w * 0.045, b = pie ? w * 0.13 : m;
  en(x, cx, cy, 1, giro, () => { x.save(); x.shadowColor = 'rgba(42,21,51,.4)'; x.shadowBlur = 30; x.shadowOffsetY = 12; x.fillStyle = '#fff'; x.fillRect(-w / 2 - m, -h / 2 - m, w + 2 * m, h + m + b); x.restore(); cubrir(x, foto, -w / 2, -h / 2, w, h, z); if (pie) texto(x, pie, 0, h / 2 + b * 0.12, 'Caveat', w * 0.085, T, { ancho: w * 0.96, lineas: 1 }); });
  return h + m + b;
}
const cuando = (l) => new Intl.ListFormat('es', { type: 'conjunction' }).format(l);

// ══════════ RESUMEN ANIMADO ══════════
export const ANCHO = 1080, ALTO = 1350;
const W = ANCHO, H = ALTO;
function tapete(x, t, fondo, cuadro) { x.fillStyle = fondo; x.fillRect(0, 0, W, H); const s = 90; for (let f = 0; f < 5; f++) for (let c = -1; c < 13; c++) if ((f + c) % 2 === 0) { x.globalAlpha = 0.2 + f * 0.17; x.fillStyle = cuadro; x.fillRect(c * s + ((t * 22) % (2 * s)) - s, H - (5 - f) * s, s, s); } x.globalAlpha = 1; }
function confeti(x, t) { const col = ['#FFCB1F', '#E63B23', '#2F8F83', '#FFB9CC', '#fff', '#4F6BD8']; for (let i = 0; i < 70; i++) { const s = (i * 97.3) % 1; const px = ((i * 173.7) % W) + Math.sin(t * 2 + i) * 30; const py = ((i * 311.1) % H + t * (170 + (i * 37) % 200)) % (H + 60) - 30; en(x, px, py, 1, t * 3 + i + s, () => { x.fillStyle = col[i % 6]; x.fillRect(-11, -6, 22, 12 * Math.abs(Math.cos(t * 5 + i)) + 2); }); } }

/** Lista de escenas con su duración en segundos. Todas duran un número par: es lo que dura un compás de la música. */
export function escenas(m) {
  const e = []; const largo = m.platos.length > 10 ? 2 : m.platos.length > 6 ? 3 : 4;
  e.push([4, (x, t) => { tapete(x, t, '#FFB9CC', '#F58FA9');
    texto(x, 'Recuerdo de', W / 2, 150 - 60 * (1 - suave(entre(t, 0.1, 0.6))), 'Bricolage', 46, '#6A3551');
    en(x, W / 2, 330, bote(entre(t, 0.3, 1)), -0.03, () => texto(x, m.nombre, 0, -120, 'Shrikhand', 150, '#C5281C', { ancho: 920, lineas: 2 }));
    if (t > 0.8) { x.globalAlpha = entre(t, 0.8, 1.2); texto(x, m.fecha || '', W / 2, 555, 'Bricolage', 44, T); x.globalAlpha = 1; }
    const s = bote(entre(t, 0.9, 1.6)); en(x, W / 2, 1230, s, Math.sin(t * 6) * 0.04, () => buho(x, m.casa, 0, 0, 560)); }]);
  e.push([4, (x, t) => { tapete(x, t, '#FFCB1F', '#F5B400'); const g = m.gente.slice(0, 16), n = g.length; const col = n <= 2 ? n : n <= 6 ? Math.min(3, Math.ceil(n / 2)) || 1 : n <= 9 ? 3 : 4; const fil = Math.ceil(n / col); const cw = 960 / col, ch = Math.min(440, 980 / fil); const top = 250 + (980 - ch * fil) / 2;
    texto(x, n === 1 ? 'A la mesa' : `${m.gente.length} a la mesa`, W / 2, 110, 'Shrikhand', 110, T);
    g.forEach((c, i) => { const f = Math.floor(i / col); const enF = f === fil - 1 ? n - f * col : col; const cx = W / 2 + ((i % col) - (enF - 1) / 2) * cw; const cy = top + (f + 1) * ch - 66; const p = bote(entre(t, 0.2 + i * 0.13, 0.75 + i * 0.13));
      en(x, cx, cy, p, Math.sin(t * 5 + i) * 0.05, () => buho(x, c.img, 0, 0, Math.min(ch - 84, cw * 1.05))); if (p > 0.8) texto(x, c.nombre, cx, cy + 6, 'Bricolage', 42, T, { ancho: cw - 16, lineas: 1 }); }); }]);
  const tonos = [['#FFB9CC', '#F58FA9', '#C5281C'], ['#BFE3D9', '#97CDBF', '#1F6B5E'], ['#FFD98A', '#F7C25A', '#A8431C'], ['#D9CCF2', '#BFAAE6', '#53358A']];
  m.platos.forEach((p, i) => e.push([largo, (x, t) => { const [a, b, c] = tonos[i % 4]; tapete(x, t, a, b); const q = suave(entre(t, 0, 0.6)); const sale = suave(entre(t, 0.4, 1));
    vinilo(x, W / 2 + 190 * sale, 440, 268, t * 2.6, c); en(x, W / 2 - 110 * sale, 440 - 700 * (1 - q), 1, (1 - q) * -2, () => plato(x, p, 0, 0, 300));
    texto(x, `${p.tipo === 'postre' ? 'Postre' : 'Plato'} ${p.n}`, W / 2, 56, 'Bricolage', 42, c);
    const s = bote(entre(t, 0.45, 0.95)); en(x, W / 2, 790, s, 0, () => { let y = texto(x, p.titulo, 0, 0, 'Shrikhand', 96, T, { ancho: 960, lineas: 2 }) + 22; if (p.cancion) y += texto(x, '♪ ' + p.cancion, 0, y, 'Bricolage', 46, c, { ancho: 940, lineas: 2, alto: 1.2 }) + 24;
      if (p.autor) { x.font = letra('Bricolage', 46); const w = Math.min(600, x.measureText(p.autor.nombre).width); buho(x, p.autor.img, -w / 2 - 20, y + 150, 150); texto(x, p.autor.nombre, 60, y + 66, 'Bricolage', 46, T, { ancho: 600, lineas: 1 }); } }); }]));
  if (m.podio.length) e.push([6, (x, t) => { tapete(x, t, '#FFCB1F', '#F5B400'); if (t > 2.4) confeti(x, t - 2.4); texto(x, 'Las estrellas Mochuelín', W / 2, 80, 'Shrikhand', 92, T, { ancho: 980, lineas: 1 });
    const [a, b, c] = m.podio; [[b, 0], [a, 1], [c, 2]].forEach(([p, k]) => { if (!p) return; const alto = { 1: 440, 2: 320, 3: 230 }[p.puesto] || 230; const ini = { 1: 1.8, 2: 1, 3: 0.3 }[p.puesto] ?? 0.3; const cx = 210 + k * 330; const h = alto * suave(entre(t, ini, ini + 0.6)); if (!h) return;
      x.fillStyle = { 1: '#E63B23', 2: '#1F7A6B', 3: '#7E57C2' }[p.puesto] || '#7E57C2'; x.beginPath(); x.roundRect(cx - 152, 1300 - h, 304, h + 60, [36, 36, 0, 0]); x.fill(); x.save(); x.clip(); texto(x, p.puesto + 'º', cx, 1300 - h + 26, 'Shrikhand', 100, '#fff'); x.restore();
      const s = bote(entre(t, ini + 0.35, ini + 0.9)); en(x, cx, 1300 - alto - 14, s, 0, () => { texto(x, p.titulo, 0, -88, 'Bricolage', 33, T, { ancho: 306, lineas: 2 }); if (p.autor) { texto(x, p.autor.nombre, 0, -140, 'Shrikhand', 46, T, { ancho: 300, lineas: 1 }); buho(x, p.autor.img, 0, -146, p.puesto === 1 ? 300 : 230); } else plato(x, p, 0, -260, 110); }); }); }]);
  if (m.premios.length) e.push([m.premios.length > 1 ? 6 : 4, (x, t) => { tapete(x, t, '#D9CCF2', '#BFAAE6'); texto(x, 'Premios especiales', W / 2, 80, 'Shrikhand', 92, T);
    const n = m.premios.length, h = Math.min(360, 1050 / n); const y0 = 270 + (1020 - n * h) / 2; m.premios.forEach((p, i) => { const q = suave(entre(t, 0.3 + i * 0.9, 0.9 + i * 0.9)); if (!q) return; const y = y0 + i * h; x.save(); x.translate((i % 2 ? 1 : -1) * (1 - q) * 1100, 0); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(60, y, 960, h - 36, 48); x.fill();
      en(x, 200, y + (h - 36) / 2, bote(entre(t, 0.7 + i * 0.9, 1.3 + i * 0.9)), Math.sin(t * 3 + i) * 0.06, () => p.img && x.drawImage(p.img, -105, -116, 210, 231));
      const g = p.platos.slice(0, 2); let yy = y + (h - 36) / 2 - 112; yy += texto(x, p.nombre, 340, yy, 'Bricolage', 42, p.color, { ancho: 650, lineas: 1, alin: 'left' }) + 10; yy += texto(x, g.map((q2) => q2.titulo).join(' y '), 340, yy, 'Shrikhand', 58, T, { ancho: 650, lineas: 2, alin: 'left' }) + 10; const au = [...new Set(g.map((q2) => q2.autor?.nombre).filter(Boolean))]; if (au.length) texto(x, 'de ' + cuando(au), 340, yy, 'Bricolage', 40, '#6A3551', { ancho: 650, lineas: 1, alin: 'left' }); x.restore(); }); }]);
  if (m.foto) e.push([6, (x, t) => { x.fillStyle = '#1E0F2B'; x.fillRect(0, 0, W, H); for (let i = 0; i < 14; i++) { const k = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7); const px = i * 84 - 6, py = 74 + 34 * Math.sin(i * 0.9); x.globalAlpha = 0.25 * k; circ(x, px, py, 46, '#FFCB1F'); x.globalAlpha = 1; circ(x, px, py, 15, ['#FFCB1F', '#FF8F6B', '#FFB9CC'][i % 3]); }
    const q = suave(entre(t, 0.1, 0.8)); const vert = (m.foto.naturalHeight || m.foto.height) > (m.foto.naturalWidth || m.foto.width); const s = 1.5 - 0.5 * q; x.globalAlpha = q; en(x, W / 2, 670, s, 0, () => polaroid(x, m.foto, 0, 0, vert ? 720 : 900, -0.04 + 0.02 * q, m.nombre, 1 + t * 0.012)); x.globalAlpha = 1;
    const f = entre(t, 0.75, 1.15); if (f > 0 && f < 1) { x.globalAlpha = 1 - f; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; } }]);
  e.push([4, (x, t) => { tapete(x, t, '#FFB9CC', '#F58FA9'); confeti(x, t); texto(x, '¡Hasta la próxima cena!', W / 2, 130, 'Shrikhand', 120, '#C5281C', { ancho: 940 }); const g = m.gente.slice(0, 7); g.forEach((c, i) => en(x, W / 2 + (i - (g.length - 1) / 2) * Math.min(190, 900 / g.length), 1000 - Math.abs(Math.sin(t * 5 + i * 0.7)) * 70, bote(entre(t, 0.2 + i * 0.08, 0.7 + i * 0.08)), 0, () => buho(x, c.img, 0, 0, 330)));
    texto(x, 'mochuelin.es', W / 2, 1120, 'Bricolage', 56, T); }]);
  return e;
}
export const duracion = (e) => e.reduce((s, x) => s + x[0], 0);
export function pintar(x, e, t) {
  let i = 0, ini = 0; while (i < e.length - 1 && t >= ini + e[i][0]) ini += e[i++][0];
  const d = Math.min(t - ini, e[i][0]); const k = i && d < 0.55 ? suave(d / 0.55) : 1;
  x.globalAlpha = 1; if (k < 1) { e[i - 1][1](x, e[i - 1][0]); x.save(); x.beginPath(); x.arc(W / 2, H / 2, 880 * k, 0, TAU); x.clip(); }
  e[i][1](x, d); if (k < 1) x.restore();
}

// ── música propia: sirve cuando no hay canción y para el vídeo descargado ──
/** Programa la melodía de Mochuelín en «sale» durante «seg» segundos. Un compás dura dos. */
export function tocar(ac, sale, seg) {
  const v = ac.createGain(); v.gain.value = 0.5; const com = ac.createDynamicsCompressor(); v.connect(com); com.connect(sale); const t0 = ac.currentTime + 0.08; const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const nota = (n, t, d, vol, tipo) => { if (t >= seg) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.value = hz(n); g.gain.setValueAtTime(0.0001, t0 + t); g.gain.exponentialRampToValueAtTime(vol, t0 + t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + d); o.connect(g); g.connect(v); o.start(t0 + t); o.stop(t0 + t + d + 0.05); };
  const ruido = ac.createBuffer(1, ac.sampleRate * 0.1, ac.sampleRate); const datos = ruido.getChannelData(0); for (let i = 0; i < datos.length; i++) datos[i] = (Math.random() * 2 - 1) * (1 - i / datos.length) ** 3;
  const golpe = (t, vol, f) => { if (t >= seg) return; const b = ac.createBufferSource(), h = ac.createBiquadFilter(), g = ac.createGain(); b.buffer = ruido; h.type = 'highpass'; h.frequency.value = f; g.gain.value = vol; b.connect(h); h.connect(g); g.connect(v); b.start(t0 + t); };
  const acordes = [[48, 60, 64, 67], [45, 60, 64, 69], [41, 60, 65, 69], [43, 59, 62, 67]]; const melo = [[76, , 79, 76, , 72, 74, ], [76, , 74, 72, , 69, 72, ], [77, , 81, 77, , 76, 74, ], [74, 76, 74, 71, , 67, 71, 74]];
  for (let c = 0; c * 2 < seg; c++) { const [b, ...a] = acordes[c % 4], t = c * 2; const fin = t + 2 >= seg;
    [0, 0.75, 1, 1.5].forEach((q, i) => nota(b + (i === 1 ? 7 : 0) - 0, t + q, 0.42, 0.5, 'triangle')); [0.25, 0.75, 1.25, 1.75].forEach((q) => a.forEach((n) => nota(n, t + q, 0.2, 0.1, 'triangle')));
    for (let i = 0; i < 8; i++) { golpe(t + i * 0.25, i % 2 ? 0.16 : 0.07, 7000); const n = melo[c % 4][i]; if (n && c > 0 && !fin) { nota(n, t + i * 0.25, 0.42, 0.34, 'sine'); nota(n + 12, t + i * 0.25, 0.14, 0.1, 'sine'); } } golpe(t + 0.5, 0.35, 1800); golpe(t + 1.5, 0.35, 1800);
    if (fin) [72, 76, 79, 84].forEach((n, i) => nota(n, t + i * 0.25, 1.2, 0.3, 'sine')); }
  return () => { v.gain.setTargetAtTime(0, ac.currentTime, 0.08); setTimeout(() => v.disconnect(), 500); };
}
export const seGraba = () => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
/** Graba el resumen en tiempo real con la música propia. «ac» se crea con el toque de la persona. */
export function grabar(m, ac, lienzo, avance) {
  const e = escenas(m), dura = duracion(e); const x = lienzo.getContext('2d'); const tipo = ['video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  let para = () => {};
  const hecho = new Promise((ok, no) => {
    pintar(x, e, 0); const pista = ac.createMediaStreamDestination(); const s = lienzo.captureStream(30); s.addTrack(pista.stream.getAudioTracks()[0]); const g = new MediaRecorder(s, { mimeType: tipo, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128000 }); const trozos = []; let mal = null, id;
    g.ondataavailable = (q) => q.data.size && trozos.push(q.data); g.onerror = () => { mal = new Error('No he podido grabar el vídeo.'); if (g.state !== 'inactive') g.stop(); };
    const calla = tocar(ac, pista, dura); const t0 = performance.now(); let antes = t0;
    const acaba = (err) => { if (mal === null && err) mal = err; cancelAnimationFrame(id); calla(); if (g.state !== 'inactive') g.stop(); };
    g.onstop = () => { s.getTracks().forEach((q) => q.stop()); mal ? no(mal) : ok(new Blob(trozos, { type: tipo.split(';')[0] })); };
    para = () => acaba(Object.assign(new Error('Vídeo cancelado.'), { cancelado: true }));
    const paso = (a) => { if (a - antes > 1500) return acaba(Object.assign(new Error('Deja Mochuelín abierto mientras preparo el vídeo.'), { nuestro: true })); antes = a; const t = (a - t0) / 1000; pintar(x, e, Math.min(t, dura)); avance(Math.min(1, t / dura)); if (t > dura + 0.2) acaba(); else id = requestAnimationFrame(paso); };
    g.start(1000); id = requestAnimationFrame(paso);
  });
  return { hecho, para: () => para() };
}

// ══════════ MENÚ RECUERDO ══════════
const gris = (i, w, h, claro = 0) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(i, 0, 0, w, h); const d = x.getImageData(0, 0, w, h); for (let k = 0; k < d.data.length; k += 4) { const v = 0.3 * d.data[k] + 0.59 * d.data[k + 1] + 0.11 * d.data[k + 2]; d.data[k] = d.data[k + 1] = d.data[k + 2] = v + (255 - v) * claro; } x.putImageData(d, 0, 0); return c; };
/** Una página A4 con la foto, los premios y los platos. «bn» la prepara para una impresora en blanco y negro. */
export function menuRecuerdo(m, bn = false, escala = 1) {
  const w = 1240, h = 1754; const c = document.createElement('canvas'); c.width = w * escala; c.height = h * escala; const x = c.getContext('2d'); x.scale(escala, escala);
  const rojo = bn ? '#000' : '#C5281C', verde = bn ? '#333' : '#1F6B5E', flojo = bn ? '#333' : '#6A3551', tinta = bn ? '#000' : T; const img = (i, a = 400, b = 400) => (i && bn ? gris(i, a, b, 0.25) : i);
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  if (bn) { x.strokeStyle = '#000'; x.lineWidth = 7; x.strokeRect(38, 38, w - 76, h - 76); x.lineWidth = 2; x.strokeRect(54, 54, w - 108, h - 108); }
  else { const s = w / 40; for (let f = 0; f * s < h; f++) for (let k = 0; k < 40; k++) if (f < 2 || k < 2 || k > 37 || f * s > h - 2 * s - 8) { const a = k % 2, b = f % 2; if (a || b) { x.fillStyle = a && b ? '#D8321F' : '#F3A79D'; x.fillRect(k * s, f * s, s + 0.5, s + 0.5); } } x.fillStyle = '#FFFBF2'; x.fillRect(66, 66, w - 132, h - 132); x.strokeStyle = '#C5281C'; x.lineWidth = 4; x.strokeRect(80, 80, w - 160, h - 160); }
  let y = 104; y += texto(x, m.nombre, w / 2, y, 'Shrikhand', 92, rojo, { ancho: 1000, lineas: m.nombre.length > 26 ? 2 : 1 }); y += 2; if (m.fecha) y += texto(x, m.fecha, w / 2, y, 'Bricolage', 27, flojo, { alto: 1.4 }); y += 26;
  const n = m.platos.length; const cols = n > 6 ? 2 : 1; const filas = Math.ceil(n / cols);
  // el podio entero (con sus empates) y, debajo, los premios especiales: tres por fila
  const podio = m.podio.filter((p) => p.puesto <= 3).slice(0, 6).map((p) => ({ nombre: PUESTOS[p.puesto].nombre, color: PUESTOS[p.puesto].color, img: m.medallas[p.puesto - 1], platos: [p] }));
  const filasDe = (l) => Array.from({ length: Math.ceil(l.length / 3) }, (_, i) => l.slice(i * 3, i * 3 + 3)); const medallas = [...filasDe(podio), ...filasDe(m.premios)]; const altoFila = 128; const altoPremios = medallas.length ? medallas.length * altoFila + 14 : 0;
  // lo que queda se reparte entre la foto y los platos
  const libre = h - 176 - y - altoPremios; const minimo = filas * (cols === 2 ? 92 : 98) + 60;
  if (m.foto) { const r = Math.max(0.75, Math.min(1.5, (m.foto.naturalWidth || m.foto.width) / (m.foto.naturalHeight || m.foto.height))); const alto = Math.max(230, Math.min(600, libre - minimo - 90)); const fw = Math.min(800, alto * r); const fh = fw / r; const f = bn ? gris(m.foto, Math.round(1200), Math.round(1200 / ((m.foto.naturalWidth || m.foto.width) / (m.foto.naturalHeight || m.foto.height)))) : m.foto;
    const lados = Math.min(2, m.gente.length); const sitio = (1040 - fw) / 2; const total = polaroid(x, f, w / 2, y + fw * 0.045 + fh / 2 + 6, fw, -0.018, cuando(m.gente.map((g) => g.nombre))); if (sitio > 130) for (let i = 0; i < lados; i++) buho(x, img(m.gente[i].img, 432, 496), i ? w - 100 - sitio / 2 : 100 + sitio / 2, y + total - 10, Math.min(210, sitio * 1.05)); y += total + 44; }
  else { const g = m.gente.slice(0, 8); const t = Math.min(190, 1000 / g.length); g.forEach((p, i) => { const cx = w / 2 + (i - (g.length - 1) / 2) * Math.min(150, 1000 / g.length); buho(x, img(p.img, 432, 496), cx, y + t, t * 0.95); texto(x, p.nombre, cx, y + t, 'Bricolage', 24, tinta, { ancho: Math.min(146, 1000 / g.length), lineas: 1 }); }); y += t + 62; }
  medallas.forEach((l, f) => l.forEach((p, i) => { const cw = 340; const x0 = w / 2 + (i - l.length / 2) * cw; const y0 = y + f * altoFila; const g = p.platos.slice(0, 2); if (p.img) x.drawImage(img(p.img, 400, 440), x0 + 6, y0 + 8, 84, 92);
    const tx = x0 + 100, tw = cw - 112; const o = { ancho: tw, alin: 'left' }; let yy = y0 + 2; yy += texto(x, p.nombre, tx, yy, 'Bricolage', 20, bn ? '#333' : p.color, { ...o, lineas: 1, alto: 1.3 }); yy += texto(x, g.map((q) => q.titulo).join(' y '), tx, yy, 'Shrikhand', 27, tinta, { ...o, lineas: 2, alto: 1.1 }) + 2; const au = [...new Set(g.map((q) => q.autor?.nombre).filter(Boolean))]; if (au.length) texto(x, cuando(au), tx, yy, 'Bricolage', 23, flojo, { ...o, lineas: 1, alto: 1.2 }); })); y += altoPremios;
  const fin = h - 168; const paso = Math.min(cols === 2 ? 132 : 142, (fin - y) / filas); const k = Math.min(1, paso / 112); const ancho = cols === 2 ? 510 : 980; y += Math.max(0, (fin - y - paso * filas) / 2);
  x.strokeStyle = bn ? '#000' : '#E8B9AE'; x.lineWidth = 2; if (paso > 60) { x.setLineDash([3, 10]); x.lineCap = 'round'; x.beginPath(); x.moveTo(130, y - 8); x.lineTo(w - 130, y - 8); x.stroke(); x.setLineDash([]); }
  m.platos.forEach((p, i) => { const col = cols === 2 ? Math.floor(i / filas) : 0; const x0 = cols === 2 ? 106 + col * 524 : (w - ancho) / 2; const cy = y + (i % filas) * paso + paso / 2; const r = 48 * k;
    if (bn) { x.lineWidth = 2.5; x.strokeStyle = '#000'; x.beginPath(); x.arc(x0 + r, cy, r, 0, TAU); x.stroke(); const d = p.foto ? null : p.dibujo; if (d) x.drawImage(img(d), x0 + r * 0.32, cy - r * 0.68, r * 1.36, r * 1.36); else { x.save(); x.beginPath(); x.arc(x0 + r, cy, r * 0.9, 0, TAU); x.clip(); cubrir(x, gris(p.foto, 300, Math.round(300 * p.foto.naturalHeight / p.foto.naturalWidth)), x0 + r * 0.1, cy - r * 0.9, r * 1.8, r * 1.8); x.restore(); } } else plato(x, p, x0 + r, cy, r);
    // de quién es: con su mochuelo, a la derecha si hay sitio y si no en su propio renglón
    const au = p.autor, lado = cols === 1; const tx = x0 + 2 * r + 24, tw = ancho - 2 * r - 24 - (p.media !== null ? 96 * k : 0) - (au && lado ? 190 * k : 0); const alto = 40 * k + (p.cancion ? 28 * k : 0) + (au && !lado ? 32 * k : 0); let yy = cy - alto / 2;
    yy += Math.max(38 * k, texto(x, p.titulo, tx, yy, 'Shrikhand', 34 * k, tinta, { ancho: tw, lineas: 1, alin: 'left', alto: 1.15 })); if (p.cancion) { texto(x, '♪ ' + p.cancion, tx, yy, 'Bricolage', 23 * k, rojo, { ancho: tw, lineas: 1, alin: 'left', alto: 1.3 }); yy += 28 * k; }
    if (au && lado) { const ax = x0 + ancho - (p.media !== null ? 190 : 94) * k; buho(x, img(au.img, 432, 496), ax, cy + 20 * k, 66 * k); texto(x, au.nombre, ax, cy + 21 * k, 'Bricolage', 25 * k, tinta, { ancho: 176 * k, lineas: 1, alto: 1.15 }); }
    else if (au) { buho(x, img(au.img, 432, 496), tx + 16 * k, yy + 32 * k, 32 * k); texto(x, au.nombre, tx + 40 * k, yy + 2 * k, 'Bricolage', 24 * k, tinta, { ancho: tw - 40 * k, lineas: 1, alin: 'left', alto: 1.25 }); }
    if (p.media !== null) { const ex = x0 + ancho - 74 * k; en(x, ex, cy, 0.42 * k, 0, () => { x.translate(-50, -50); x.fillStyle = bn ? '#fff' : '#FFCB1F'; x.fill(ESTRELLA); x.strokeStyle = tinta; x.lineWidth = 6; x.stroke(ESTRELLA); }); texto(x, String(p.media).replace('.', ','), ex + 28 * k, cy - 19 * k, 'Shrikhand', 32 * k, tinta, { ancho: 70 * k, lineas: 1, alin: 'left', alto: 1.15 }); } });
  buho(x, img(m.casa, 432, 496), w / 2 - 112, h - 92, 62); texto(x, 'mochuelin.es', w / 2 - 74, h - 142, 'Bricolage', 26, verde, { alin: 'left' });
  return c;
}
