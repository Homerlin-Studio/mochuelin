// Medir el uso para la administración. Nunca molesta: si falla, no pasa nada.
import { rpc, sesion, esDemo, guarda } from './api.js';
import { instalada } from './cuenta.js';

export const apuntar = (tipo, codigo) => { if (sesion() && codigo && codigo !== 'ejemplo' && !esDemo(codigo)) rpc('jg_uso', { sesion: sesion(), tipo, codigo }).catch(() => {}); };
/** Una vez al día, desde qué aparato se entra */
export function apuntarVisita() {
  const u = navigator.userAgent; const aparato = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iphone' : /Android/.test(u) ? 'android' : 'ordenador';
  const hoy = new Date().toDateString() + aparato + instalada(); if (!sesion() || guarda.lee('visita') === hoy) return;
  rpc('jg_uso', { sesion: sesion(), tipo: aparato, instalada: instalada() }).then(() => guarda.pon('visita', hoy)).catch(() => {});
}
