import { CONFIG } from './config.js';
import { esDemo, llave } from './api.js';

// ── buscar ──
export const idDe = (t) => (t || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/)?.[1] || null;
export const enlace = (c) => (c.yt ? `https://www.youtube.com/watch?v=${c.yt}` : `https://open.spotify.com/track/${c.id}`);
const FALLOS = {
  cupo: 'Hoy ya se han hecho todas las búsquedas que permite YouTube. Pega el enlace de la canción desde YouTube.',
  despacio: 'Has buscado muchas veces seguidas. Espera un rato o pega el enlace desde YouTube.',
  sin_clave: 'El buscador aún no está encendido. Pega el enlace de la canción desde YouTube.',
  invitado: 'Tu móvil ya no está vinculado a esta jornada.',
};
async function pide(codigo, cuerpo) {
  if (esDemo(codigo)) throw Object.assign(new Error('En la jornada de prueba no hay buscador. Pega un enlace de YouTube.'), { nuestro: true });
  let r;
  try {
    r = await fetch(`${CONFIG.supabaseUrl}/functions/v1/jg-musica`, { method: 'POST',
      headers: { apikey: CONFIG.supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo, token: llave(codigo), ...cuerpo }) });
  } catch { throw Object.assign(new Error('No hay conexión con el buscador. Prueba otra vez.'), { red: true }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(FALLOS[d.error] || 'El buscador no responde. Prueba otra vez.'), { nuestro: !!FALLOS[d.error] });
  return d.canciones;
}
export const buscar = (codigo, q) => pide(codigo, { q });

// Del título del vídeo al título para la carta: «Artista - Canción (Official Video)»
export function aCancion(v) {
  const t = v.titulo.replace(/\s*[([][^)\]]*(?:official|oficial|video|v[ií]deo|audio|lyric|letra|hd|4k|remaster|visuali[sz]er|en vivo|directo)[^)\]]*[)\]]/gi, '').replace(/\s*[|｜].*$/, '').trim() || v.titulo;
  const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  const canal = (v.canal || '').replace(/\s*-\s*Topic$|VEVO$/i, '').trim();
  const [artista, titulo] = m ? [m[1], m[2]] : [canal, t];
  return { yt: v.yt, titulo: titulo.slice(0, 120), artista: artista.slice(0, 80), portada: v.portada };
}
export async function deEnlace(codigo, id) {
  try {
    const [v] = await pide(codigo, { id });
    if (!v) throw Object.assign(new Error('Ese vídeo no existe o es privado.'), { nuestro: true, firme: true });
    if (!v.incrustable) throw Object.assign(new Error('Ese vídeo no deja sonar fuera de YouTube. Prueba con otro de la misma canción.'), { nuestro: true, firme: true });
    return aCancion(v);
  } catch (e) {
    if (e.firme) throw e;
    return { yt: id, titulo: '', artista: '', portada: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` };
  }
}

// ── reproducir ──
let carga;
const youtube = () => (carga ||= new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT);
  window.onYouTubeIframeAPIReady = () => ok(window.YT);
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = no; document.head.append(s); setTimeout(no, 12000);
}).catch((e) => { carga = null; throw e || new Error('YouTube no carga'); }));
/** Pone el reproductor en «caja». Devuelve la función que lo quita. */
export function reproductor(caja, ids, { fallo, estado }) {
  let vivo = true, p; const d = document.createElement('div'); caja.replaceChildren(d);
  youtube().then((YT) => {
    if (!vivo) return;
    p = new YT.Player(d, { width: '100%', height: '100%', host: 'https://www.youtube-nocookie.com', videoId: ids[0],
      playerVars: { playsinline: 1, rel: 0, origin: location.origin, ...(ids.length > 1 && { playlist: ids.slice(1).join(',') }) },
      events: { onError: (e) => vivo && fallo([101, 150].includes(e.data) ? 'Este vídeo no deja sonar aquí.' : 'Este vídeo no está disponible.'), onStateChange: (e) => vivo && estado?.(e.data === 1) } });
  }).catch(() => vivo && fallo('YouTube no ha cargado.'));
  return () => { vivo = false; try { p?.destroy(); } catch { /* ya no está */ } };
}
