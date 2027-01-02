import { CONFIG } from './config.js';
import { demo } from './demo.js';

export const hayServidor = !!CONFIG.supabaseUrl;

// ── memoria del móvil: qué jornadas tengo y con qué llave ──
let respaldo = {};
export const guarda = {
  lee(k, d) { try { return JSON.parse(localStorage.getItem('moch:' + k)) ?? d; } catch { return respaldo[k] ?? d; } },
  pon(k, v) { respaldo[k] = v; try { localStorage.setItem('moch:' + k, JSON.stringify(v)); } catch { /* sin espacio o bloqueado */ } },
};
export const misJornadas = () => guarda.lee('mias', []);
export function recordar(codigo, token, j) {
  const m = misJornadas().filter((x) => x.codigo !== codigo);
  const yo = j.comensales.find((c) => c.id === j.yo);
  m.unshift({ codigo, token, nombre: j.nombre, fecha: j.fecha, anfitrion: !!yo?.anfitrion });
  guarda.pon('mias', m);
}
export const olvidar = (codigo) => guarda.pon('mias', misJornadas().filter((x) => x.codigo !== codigo));

// ── sesión de la cuenta ──
// También va en una cookie: el iPhone copia las cookies, y no lo demás, cuando se añade la app a la pantalla de inicio.
const GALLETA = 'moch_ses', caja = () => `; path=${new URL('.', location.href).pathname}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
export function ponSesion(t) { guarda.pon('ses', t); document.cookie = `${GALLETA}=${t || ''}; max-age=${t ? 31536000 : 0}${caja()}`; }
export function sesion() {
  const s = guarda.lee('ses', null); if (s) return s;
  const c = document.cookie.match(/(?:^|; )moch_ses=([a-f0-9]{64})/)?.[1]; if (c) guarda.pon('ses', c);
  return c || null;
}
export const llave = (codigo) => (!esDemo(codigo) && sesion()) || misJornadas().find((x) => x.codigo === codigo)?.token || null;


export async function rpc(fn, args) {
  let r;
  try {
    r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: CONFIG.supabaseKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
  } catch { throw Object.assign(new Error('No hay conexión. Prueba otra vez.'), { red: true }); }
  const txt = await r.text();
  const d = txt ? JSON.parse(txt) : null;
  if (!r.ok) {
    // P0001 = mensajes escritos por nosotros para la persona
    if (d?.code === 'P0001') throw Object.assign(new Error(d.message), { nuestro: true });
    console.error(fn, d);
    throw new Error('Algo ha fallado. Prueba otra vez.');
  }
  return d;
}
const servidor = {
  crear: (datos) => rpc('jg_crear', { datos, sesion: sesion() }),
  ver: (codigo, token, rev) => rpc('jg_ver', { codigo, token, rev }),
  entrar: (codigo, comensal, nombre) => rpc('jg_entrar', { codigo, comensal, nombre, sesion: sesion() }),
  accion: (codigo, token, accion, datos = {}) => rpc('jg_accion', { codigo, token, accion, datos }),
  recuerdo: (codigo, token, accion, datos = {}) => rpc('jg_recuerdo', { codigo, token, accion, datos }),
  recordar: (codigo, token) => rpc('jg_recordar', { codigo, token }),
  repetida: (codigo, token, clase, titulo, plato) => rpc('jg_repetida', { codigo, token, clase, titulo, plato }),
  avisos: (codigo, token, accion, id) => rpc('jg_avisos', { codigo, token, accion, id }),
  foto: (codigo, token, foto) => rpc('jg_foto', { codigo, token, foto }),
};
export const esDemo = (codigo) => !hayServidor || codigo.startsWith('prueba');
export const api = (codigo) => (codigo ? esDemo(codigo) : !hayServidor) ? demo : servidor;

const fotos = new Map();
export function verFoto(codigo, id) {
  if (!fotos.has(id)) {
    const p = api(codigo).foto(codigo, llave(codigo), id);
    fotos.set(id, p);
    p.catch(() => fotos.delete(id));
  }
  return fotos.get(id);
}

// Encoge la foto en el propio móvil antes de subirla.
export async function encoger(archivo, tallas = [[1000, 0.78], [800, 0.7], [600, 0.6]], tope = 400000) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const [lado, q] of tallas) {
      const e = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * e); c.height = Math.round(img.naturalHeight * e);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/jpeg', q);
      if (d.length < tope) return d;
    }
  } catch { throw new Error('No he podido abrir esa foto. Prueba con otra.'); } finally { URL.revokeObjectURL(url); }
  throw new Error('Esa foto pesa demasiado.');
}
