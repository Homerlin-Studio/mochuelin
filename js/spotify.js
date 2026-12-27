import { CONFIG } from './config.js';
import { guarda } from './api.js';

export const conCuenta = !!CONFIG.spotifyClientId;
const CLIENTE = CONFIG.spotifyClientId;
const VUELTA = () => location.origin + location.pathname;
const PERMISOS = 'user-modify-playback-state user-read-playback-state playlist-modify-private playlist-modify-public';

// ── canción a partir de un enlace pegado (no hace falta cuenta) ──
export const idDe = (t) => (t || '').match(/(?:spotify:track:|open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?track\/)([A-Za-z0-9]{22})/)?.[1] || null;
export const esEnlace = (t) => /spotify\.link\/|spotify\.app\.link\/|open\.spotify\.com\/|spotify:track:/.test(t || '');
export async function cancionDe(texto) {
  const url = (texto.match(/https?:\/\/\S+/) || [])[0] || (idDe(texto) && `https://open.spotify.com/track/${idDe(texto)}`);
  if (!url) return null;
  let id = idDe(texto);
  try {
    const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(id ? `https://open.spotify.com/track/${id}` : url));
    if (r.ok) {
      const d = await r.json();
      id = id || idDe(d.iframe_url);
      if (id) return { id, titulo: d.title, artista: '', portada: /^https:\/\/[a-z0-9.-]+\.(spotifycdn\.com|scdn\.co)\//.test(d.thumbnail_url || '') ? d.thumbnail_url : null };
    }
  } catch { /* sin conexión con Spotify: seguimos con lo que hay */ }
  return id ? { id, titulo: '', artista: '', portada: null } : null;
}
export const enlace = (c) => `https://open.spotify.com/track/${c.id}`;
export const buscarFuera = (t) => `https://open.spotify.com/search/${encodeURIComponent(t || '')}`;

// ── cuenta del anfitrión (PKCE: sin claves secretas en la web) ──
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function conectar() {
  const verificador = b64(crypto.getRandomValues(new Uint8Array(48)));
  const estado = b64(crypto.getRandomValues(new Uint8Array(12)));
  guarda.pon('sp_ida', { verificador, estado, volver: location.hash });
  const reto = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador)));
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: CLIENTE, response_type: 'code',
    redirect_uri: VUELTA(), scope: PERMISOS, state: estado, code_challenge_method: 'S256', code_challenge: reto });
}
async function pideToken(cuerpo) {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: CLIENTE, ...cuerpo }) });
  if (!r.ok) throw new Error('Spotify no ha aceptado la conexión. Vuelve a conectar.');
  const d = await r.json(); const antes = guarda.lee('sp', {});
  guarda.pon('sp', { token: d.access_token, refresco: d.refresh_token || antes.refresco, caduca: Date.now() + (d.expires_in - 60) * 1000 });
}
export async function vueltaDeSpotify() {
  const q = new URLSearchParams(location.search); const ida = guarda.lee('sp_ida', null);
  if (!conCuenta || !ida || !q.get('state')) return;
  guarda.pon('sp_ida', null);
  history.replaceState(null, '', location.pathname + (ida.volver || ''));
  if (q.get('state') !== ida.estado || !q.get('code')) return;
  await pideToken({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: VUELTA(), code_verifier: ida.verificador });
}
export const conectado = () => conCuenta && !!guarda.lee('sp', null)?.refresco;
export const desconectar = () => guarda.pon('sp', null);

async function sp(metodo, ruta, cuerpo) {
  let s = guarda.lee('sp', null);
  if (Date.now() > s.caduca) { await pideToken({ grant_type: 'refresh_token', refresh_token: s.refresco }); s = guarda.lee('sp', null); }
  const r = await fetch('https://api.spotify.com/v1' + ruta, { method: metodo,
    headers: { Authorization: 'Bearer ' + s.token, ...(cuerpo && { 'Content-Type': 'application/json' }) }, body: cuerpo && JSON.stringify(cuerpo) });
  if (r.status === 401) { desconectar(); throw new Error('Spotify se ha desconectado. Vuelve a conectar.'); }
  if (r.status === 403) throw new Error('Spotify no lo permite con esta cuenta. Hace falta Premium.');
  if (!r.ok) throw Object.assign(new Error('Spotify no responde ahora mismo.'), { estado: r.status });
  const t = await r.text();
  try { return JSON.parse(t); } catch { return null; }
}
export async function sonar(c) {
  const { devices = [] } = (await sp('GET', '/me/player/devices')) || {};
  const d = devices.find((x) => x.is_active) || devices.find((x) => x.type === 'Smartphone') || devices[0];
  if (!d) throw new Error('Abre Spotify en este móvil, dale un segundo al play y vuelve aquí.');
  await sp('PUT', '/me/player/play?device_id=' + encodeURIComponent(d.id), { uris: ['spotify:track:' + c.id] });
}
export async function buscar(t) {
  const d = await sp('GET', '/search?' + new URLSearchParams({ q: t, type: 'track', limit: '8' }));
  return d.tracks.items.filter(Boolean).map((x) => ({ id: x.id, titulo: x.name, artista: x.artists.map((a) => a.name).join(', '), portada: x.album.images.at(-2)?.url || x.album.images[0]?.url || null }));
}
export async function crearLista(nombre, canciones) {
  const l = await sp('POST', '/me/playlists', { name: nombre, public: false, description: 'El menú musical de nuestra jornada, por orden de platos.' });
  await sp('POST', `/playlists/${l.id}/items`, { uris: canciones.map((c) => 'spotify:track:' + c.id) });
  return `https://open.spotify.com/playlist/${l.id}`;
}
