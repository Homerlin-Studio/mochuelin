// Pantalla del recuerdo: resumen animado con música, vídeo y menú para descargar.
import { html, useState, useEffect, useRef, useMemo } from '../vendor/preact-htm.js';
import { aviso, intenta, plural, Boton, Hoja } from './piezas.js';
import { Mochuelin } from './mochuelin.js';
import { aPdf, aBlob } from './carta.js';
import * as musica from './musica.js';
import { apuntar } from './uso.js';
import { preparar, conSonido, escenas, duracion, pintar, tocar, grabar, seGraba, menuRecuerdo, ANCHO, ALTO } from './recuerdo.js';

export async function entregar(blob, nombre) {
  const d = globalThis.claude?.use && await claude.use('downloads'); // versión de prueba dentro de Claude
  if (d) { try { await d.save({ filename: nombre, data: blob }); return true; } catch { aviso('Descarga cancelada'); } return false; }
  const f = new File([blob], nombre, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}

export function Reproductor({ ids, estado }) {
  const caja = useRef(); const [mal, setMal] = useState(null); const k = ids.join();
  useEffect(() => { setMal(null); estado?.(false); return musica.reproductor(caja.current, ids, { fallo: setMal, estado }); }, [k]);
  return html`<div class="reproductor"><div class="pantalla" ref=${caja} hidden=${!!mal}></div>${mal && html`<p>${mal}</p><a class="boton chico claro" href=${musica.enlace({ yt: ids[0] })} target="_blank" rel="noopener">Abrir en YouTube</a>`}</div>`;
}

// El sonido propio se abre con el toque de la persona; en el iPhone suena aunque esté en silencio, como un vídeo
function abreAudio() { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* no hace falta */ } const ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); return ac; }

function Resumen({ j, m, nombre, cerrar }) {
  const lienzo = useRef(); const canciones = useMemo(() => conSonido(j), []); const [cual, setCual] = useState(canciones[0]?.id || null); const cancion = canciones.find((p) => p.id === cual);
  const e = useMemo(() => escenas(m), [m]); const dura = duracion(e); const r = useRef({ t: 0, anda: false }).current; const [fase, setFase] = useState('quieto'); // quieto · anda · fin · graba
  const [av, setAv] = useState(0); const [video, setVideo] = useState(null);
  const pinta = (t) => lienzo.current && pintar(lienzo.current.getContext('2d'), e, t);
  const calla = () => { r.calla?.(); r.calla = null; r.ac?.close().catch(() => {}); r.ac = null; };
  const anda = () => { if (r.anda || r.graba) return; if (r.t >= dura) r.t = 0; r.anda = true; setFase('anda'); let antes = performance.now(); const paso = (a) => { if (!r.anda) return; r.t += Math.min(0.1, Math.max(0, (a - antes) / 1000)); antes = a; pinta(Math.min(r.t, dura - 0.01)); if (r.t >= dura) { r.anda = false; r.t = dura; setFase('fin'); return; } r.id = requestAnimationFrame(paso); }; r.id = requestAnimationFrame(paso); };
  const para = () => { r.anda = false; cancelAnimationFrame(r.id); };
  useEffect(() => { pinta(2.6); return () => { para(); calla(); r.graba?.para(); }; }, []);
  const conYoutube = (suena) => { if (r.graba || r.ac) return; if (suena) { if (r.t < dura) anda(); } else if (r.anda) { para(); setFase('quieto'); } };
  const conPropia = () => { para(); calla(); setCual(null); r.t = 0; r.ac = abreAudio(); r.calla = tocar(r.ac, r.ac.destination, dura); anda(); };
  const otra = () => { r.t = 0; if (cancion) anda(); else conPropia(); };
  const descargar = async () => {
    para(); calla(); setCual(null); setVideo(null); setFase('graba'); setAv(0); r.ac = abreAudio(); let luz; navigator.wakeLock?.request('screen').then((x) => { luz = x; }).catch(() => {});
    try { r.graba = grabar(m, r.ac, lienzo.current, setAv); const b = await r.graba.hecho; if (!b.size) throw new Error('No he podido grabar el vídeo.'); setVideo(b); } catch (x) { if (!x.cancelado) aviso(x.message, true); }
    r.graba = null; r.t = dura; calla(); luz?.release(); setFase('fin'); };
  return html`<${Hoja} titulo="El resumen" clase="cine" cerrar=${cerrar}><canvas ref=${lienzo} width=${ANCHO} height=${ALTO} role="img" aria-label=${`Resumen animado de ${j.nombre}`}></canvas>
    ${fase === 'graba' ? html`<div class="grabando"><progress max="1" value=${av}></progress><p>Preparando el vídeo: ${Math.max(0, Math.ceil(dura * (1 - av)))} s. No cierres Mochuelín.</p><button class="boton texto" onClick=${() => r.graba?.para()}>Cancelar</button></div>` : html`
    ${cancion && html`<${Reproductor} key=${cual} ids=${[cancion.cancion.yt]} estado=${conYoutube}/>`}
    ${cancion && fase === 'quieto' && html`<p class="centro"><b>Dale al play a la canción y empieza el resumen.</b></p>`}
    ${canciones.length > 1 && cancion && fase !== 'anda' && html`<label class="campo"><span>Canción</span><select value=${cual} onChange=${(x) => { para(); r.t = 0; pinta(2.6); setFase('quieto'); setCual(x.target.value); }}>${canciones.map((p) => html`<option value=${p.id}>${[p.cancion.titulo, p.cancion.artista].filter(Boolean).join(', ') || p.titulo}</option>`)}</select></label>`}
    ${video && html`<${Boton} clase="gordo" hacer=${async () => { if (await entregar(video, `${nombre}.${video.type.includes('mp4') ? 'mp4' : 'webm'}`)) apuntar('video', j.codigo); }}>Guardar el vídeo<//>`}
    <div class="fila centrada">${fase === 'fin' && html`<button class="boton claro" onClick=${otra}>Verlo otra vez</button>`}${(fase !== 'anda' || cancion) && html`<button class=${'boton ' + (cancion ? 'claro' : fase === 'quieto' ? 'gordo' : 'claro')} hidden=${!cancion && fase === 'fin'} onClick=${conPropia}>${cancion ? 'Verlo con la música de Mochuelín' : 'Empezar'}</button>`}
      ${seGraba() && fase !== 'anda' && !video && html`<${Boton} clase="claro" hacer=${descargar}>Descargar el vídeo<//>`}</div>
    ${seGraba() && fase !== 'anda' && html`<p class="flojo centro">El vídeo tarda ${Math.round(dura)} segundos en prepararse y lleva la música de Mochuelín. YouTube no permite guardar sus canciones.</p>`}`}<//>`;
}

/** Lo que se lleva cada persona: resumen y menú. «foto» es la imagen ya cargada, o null. */
export function Recuerdo({ j, foto, titulo = 'El recuerdo de la noche' }) {
  const [m, setM] = useState(null); const [ve, setVe] = useState(false); const [bn, setBn] = useState(false); const [src, setSrc] = useState(null);
  const nombre = 'recuerdo-' + (j.nombre.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/ +/g, '-').toLowerCase() || 'jornada');
  useEffect(() => { let v = true; intenta(async () => { const x = await preparar(j, foto); if (v) setM(x); }); return () => { v = false; }; }, [j.rev, foto]);
  useEffect(() => { if (j.fin === 'recuerdo') apuntar('recuerdo', j.codigo); }, [j.fin]);
  useEffect(() => { if (m) setSrc(menuRecuerdo(m, bn, 0.75).toDataURL('image/jpeg', 0.88)); }, [m, bn]);
  return html`<section class="recuerdo"><h2>${titulo}</h2>
    ${!m || !src ? html`<div class="centro"><${Mochuelin} clase="guia"/><p>Pegando los recuerdos…</p></div>` : html`
    <button class="boton gordo noche" onClick=${() => { setVe(true); apuntar('resumen', j.codigo); }}>▶ Ver el resumen animado</button>
    <img class="lamina" src=${src} alt=${`Menú recuerdo: ${plural(j.platos.length, 'plato', 'platos')}${m.premios.length ? ', premios' : ''}${m.foto ? ' y foto' : ''}`}/>
    <div class="formatos" role="group" aria-label="Color">${[[false, 'A color'], [true, 'Blanco y negro']].map(([v, t]) => html`<button aria-pressed=${bn === v} class=${bn === v ? 'on' : ''} onClick=${() => setBn(v)}>${t}</button>`)}</div>
    <div class="fila centrada"><${Boton} hacer=${async () => { if (await entregar(await aPdf([menuRecuerdo(m, bn, 2)]), nombre + '.pdf')) apuntar('menu_pdf', j.codigo); }}>Descargar PDF<//><${Boton} clase="claro" hacer=${async () => { if (await entregar(await aBlob(menuRecuerdo(m, bn, 1.5), 'image/png'), nombre + '.png')) apuntar('menu_imagen', j.codigo); }}>Como imagen<//></div>`}
    ${ve && html`<${Resumen} j=${j} m=${m} nombre=${nombre} cerrar=${() => setVe(false)}/>`}</section>`;
}
