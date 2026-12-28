// Cuenta, instalación y notificaciones: la parte sin pantallas.
import { CONFIG } from './config.js';
import { rpc, guarda, sesion, ponSesion, misJornadas, olvidar, esDemo } from './api.js';

const fallo = (m) => Object.assign(new Error(m), { nuestro: true });
const base = () => location.origin + location.pathname;

// ── quién soy ──
let yo = null; const oyen = new Set();
export const miCuenta = () => yo;
export const alCambiar = (f) => { oyen.add(f); return () => oyen.delete(f); };
const pon = (x) => { yo = x; oyen.forEach((f) => f(x)); return x; };
export async function refresca() {
  if (!sesion()) return pon(null);
  const d = await rpc('jg_yo', { sesion: sesion() });
  if (!d) ponSesion(null);
  return pon(d);
}
export const enCuenta = (accion, datos = {}) => rpc('jg_cuenta', { sesion: sesion(), accion, datos });
export const admin = (accion, datos = {}) => rpc('jg_admin', { sesion: sesion(), accion, datos });

// ── entrar ──
const FALLOS = {
  email: 'Ese correo no parece correcto.', espera: 'Acabo de mandarte un correo. Espera un minuto para pedir otro.',
  muchos: 'Has pedido muchos correos. Prueba dentro de una hora.', cupo: 'Hoy no podemos mandar más correos. Entra con Google o prueba mañana.',
  bloqueada: 'Esta cuenta está bloqueada.', existe: 'Ya hay una cuenta con ese correo. Entra con tu contraseña.', no_existe: 'No hay ninguna cuenta con ese correo.', mal: 'La contraseña no es correcta.',
  sin_clave: 'Esa cuenta entra con Google. Para usar contraseña, toca «He olvidado la contraseña».', fallos: 'Demasiados intentos. Espera 15 minutos o cambia la contraseña.', clave: 'Esa contraseña no vale. Usa al menos 8 caracteres.',
  caducado: 'Ese código ha caducado. Pide otro.', codigo: 'Ese código no es. Si has pedido más de uno, solo vale el último.', nombre: 'Escribe tu nombre.',
  google: 'Google no ha confirmado tu cuenta. Prueba con el correo.', correo: 'No he podido mandarte el correo. Prueba otra vez.',
  sin_correo: 'Todavía no se pueden mandar correos.', permiso: 'No tienes permiso para hacer eso.', texto: 'Escribe un título y un mensaje.',
};
export async function funcion(accion, datos = {}) {
  let r;
  try {
    r = await fetch(`${CONFIG.supabaseUrl}/functions/v1/jg-cuenta`, { method: 'POST', headers: { apikey: CONFIG.supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ accion, ...datos }) });
  } catch { throw Object.assign(new Error('No hay conexión. Prueba otra vez.'), { red: true }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(fallo(FALLOS[d.error] || 'Algo ha fallado. Prueba otra vez.'), { clave: d.error });
  return d;
}
let conf;
export const config = () => (conf ||= funcion('config').catch((e) => { conf = null; throw e; }));
async function abre({ sesion: s }) {
  ponSesion(s);
  // las jornadas que este móvil ya tenía de antes de las cuentas
  for (const m of misJornadas()) if (!esDemo(m.codigo) && m.token) { await enCuenta('vincular', { codigo: m.codigo, token: m.token }).catch(() => {}); olvidar(m.codigo); }
  return refresca();
}
export const alta = (email, clave, nombre) => funcion('alta', { email, clave, nombre });
export const olvido = (email) => funcion('olvido', { email });
export const confirma = async (email, codigo, clave) => abre(await funcion('confirmar', { email, codigo, clave }));
export const entra = async (email, clave) => abre(await funcion('entrar', { email, clave }));
// Las mismas reglas que comprueba la función jg-cuenta, aquí para decir qué falla mientras se escribe.
const OBVIAS = /^(.)\1+$|^(0?1234567890?|12345678|123456789|87654321|987654321|contrase(ñ|n)a\d*|password\d*|qwerty(uiop)?\d*|mochuel(o|in|ín)\d*|abcdefgh\w*|11223344|iloveyou|tequiero\d*)$/i;
/** Por qué no vale una contraseña, o null si vale. */
export function pegaDeClave(c) {
  const n = [...c].length;
  if (!n) return 'Escribe una contraseña.';
  if (n < 8) return `Es corta: ${n === 7 ? 'falta 1 carácter' : `faltan ${8 - n} caracteres`}.`;
  if (OBVIAS.test(c)) return 'Es de las primeras que probaría cualquiera. Cámbiala un poco.';
  if (c.length > 200) return 'Es demasiado larga.';
  return null;
}
const azar = () => crypto.randomUUID().replace(/-/g, '');
export function aGoogle(id) {
  const g = { nonce: azar(), estado: azar(), ruta: location.hash.replace(/^#\/?/, '') };
  guarda.pon('google', g);
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: id, redirect_uri: base(), response_type: 'id_token', scope: 'openid email profile', nonce: g.nonce, state: g.estado, prompt: 'select_account' });
}
/** Si venimos de Google, termina de entrar. Quita el pase de la dirección antes de nada. */
export async function vueltaDeGoogle() {
  if (!/[#&](id_token|error)=/.test(location.hash)) return;
  const p = new URLSearchParams(location.hash.slice(1)); const g = guarda.lee('google', null);
  history.replaceState(null, '', base() + '#/' + (g?.ruta || '')); guarda.pon('google', null);
  if (!p.get('id_token') || !g || p.get('state') !== g.estado) { if (p.get('error') !== 'access_denied') throw fallo(FALLOS.google); return; }
  await abre(await funcion('google', { token: p.get('id_token'), nonce: g.nonce }));
}
export async function sal() {
  const e = await miSuscripcion().then((s) => s?.endpoint).catch(() => null);
  await enCuenta('salir', { endpoint: e }).catch(() => {});
  ponSesion(null); pon(null);
}
export async function borraCuenta() { await enCuenta('borrar'); ponSesion(null); pon(null); }

// ── instalar ──
const ua = navigator.userAgent;
export const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const android = /Android/.test(ua);
export const movil = iOS || android;
export const dentroDeOtra = /FBAN|FBAV|Instagram|Line\/|Twitter|LinkedInApp|TikTok|Snapchat|GSA\//.test(ua);
export const otroNavegador = iOS && /CriOS|FxiOS|EdgiOS|OPT\//.test(ua);
export const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let boton = null; const oyenBoton = new Set();
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); boton = e; oyenBoton.forEach((f) => f()); });
addEventListener('appinstalled', () => { boton = null; guarda.pon('puesta', true); oyenBoton.forEach((f) => f()); });
export const hayBoton = () => !!boton;
export const alBoton = (f) => { oyenBoton.add(f); return () => oyenBoton.delete(f); };
export async function instala() { const b = boton; if (!b) return false; boton = null; b.prompt(); const r = await b.userChoice; oyenBoton.forEach((f) => f()); return r.outcome === 'accepted'; }

// ── notificaciones ──
export const puedeAvisar = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/** Ya se instaló desde este navegador, aunque ahora esté abierta en una pestaña. */
export const puesta = () => guarda.lee('puesta', false);
/** 'si' · 'no' (bloqueadas) · 'falta' (sin preguntar) · 'instalar' (iPhone sin instalar) · 'imposible' */
export const estadoAvisos = () => (!puedeAvisar() ? (iOS && !instalada() ? 'instalar' : 'imposible') : { granted: 'si', denied: 'no' }[Notification.permission] || 'falta');
const obrero = () => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);
const miSuscripcion = async () => (puedeAvisar() ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null);
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function suscribe() {
  const [o, { vapid }] = await Promise.all([obrero(), config()]); const clave = bytes(vapid);
  let s = await o.pushManager.getSubscription();
  const suya = s?.options?.applicationServerKey && new Uint8Array(s.options.applicationServerKey);
  if (suya && (suya.length !== clave.length || suya.some((x, i) => x !== clave[i]))) { await s.unsubscribe(); s = null; }
  s ||= await o.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave });
  const { endpoint, keys } = s.toJSON();
  await enCuenta('suscribir', { endpoint, ...keys });
}
/** Hay que llamarla desde un toque: el iPhone lo exige. */
export async function activaAvisos() {
  const p = await Notification.requestPermission();
  if (p !== 'granted') return false;
  await suscribe();
  return true;
}
export const alDia = () => (sesion() && puedeAvisar() && Notification.permission === 'granted' ? suscribe() : null);
navigator.serviceWorker?.addEventListener('message', (e) => { if (typeof e.data?.ruta === 'string') location.hash = '#/' + e.data.ruta; });
