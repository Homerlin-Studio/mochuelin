import { html, render, useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from '../vendor/preact-htm.js';
import qrcode from '../vendor/qrcode.js';
import { api, hayServidor, esDemo, guarda, misJornadas, recordar, olvidar, llave, sesion, verFoto, encoger } from './api.js';
import { ir, cx, fechaLarga, hora, y, plural, aviso, Avisos, intenta, pregunta, Preguntas, Barra, Boton, Hoja, Interruptor, Opciones, Campo } from './piezas.js';
import * as cuenta from './cuenta.js';
import { Acceso, Empujones, MiCuenta, Admin } from './pantallas-cuenta.js';
import { Mochuelin, Estrellas, Votar, PLUMAS } from './mochuelin.js';
import { avatar } from './avatares.js';
import { CATEGORIAS, sitio, ordenar, clasificar } from './orden.js';
import { DIBUJOS, dibujoDe, dibujoDelPlato, seDestapa, partes, svg } from './dibujos.js';
import { PLANTILLAS, FORMATOS, plantilla, dibujar, pdf, imagen } from './carta.js';
import { entregar, Reproductor, Recuerdo } from './resumen.js';
import { PREMIOS, medalla, ganados } from './recuerdo.js';
import { MisAlergias, AlergiasMesa, alergiasEnTexto } from './alergias.js';
import { conocida, claseDe } from './clases.js';
import { ElegirClase, repetida, yaHay } from './elegir-clase.js';
import { Guia, Ayuda } from './guia.js';
import { Estadisticas } from './estadisticas.js';
import { apuntar, apuntarVisita } from './uso.js';
import * as musica from './musica.js';
import { sugiere, enTexto } from './direccion.js';

// Google Maps: vale una dirección, unas coordenadas o el enlace que da «Compartir»
const ENLACE_MAPS = /https:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.|maps\.)?google\.[a-z]{2,3}(?:\.[a-z]{2})?\/maps)[^\s]*/i;
const enMaps = (t) => t.match(ENLACE_MAPS)?.[0] || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(t);
const esTexto = (t) => !ENLACE_MAPS.test(t) && !/^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/.test(t);
function Ubicacion({ v, pon, extra, ponExtra }) {
  const [lista, setLista] = useState([]); const [estado, setEstado] = useState(null); const escrito = useRef(null);
  // solo busca lo que se acaba de escribir: ni lo ya guardado ni lo recién elegido
  useEffect(() => {
    if (escrito.current !== v || v.trim().length < 5 || !esTexto(v)) { setLista([]); return; }
    const c = new AbortController(); const t = setTimeout(() => sugiere(v.trim(), c.signal).then((l) => { setLista(l); setEstado(l.length ? null : 'nada'); }).catch((e) => { if (e.name !== 'AbortError') { setLista([]); setEstado('fallo'); } }), 450);
    return () => { clearTimeout(t); c.abort(); };
  }, [v]);
  const elige = (d) => { escrito.current = null; setLista([]); setEstado(d.conNumero ? null : 'numero'); pon(enTexto(d)); };
  const nota = { nada: 'No encuentro esa dirección. Repásala o déjala así si es correcta.', fallo: 'Ahora no puedo sugerir direcciones. Escríbela completa.', numero: 'Añade el número detrás de la calle.' }[estado];
  return html`<div class="ubicacion"><${Campo} titulo="Dirección"><input required pattern=".*\\S.*" title="Escribe la dirección de la cena" maxlength="400" autocomplete="off" placeholder="Calle, número y ciudad" value=${v} onInput=${(e) => { escrito.current = e.target.value; setEstado(null); pon(e.target.value); }}/><//>
    ${lista.length > 0 && html`<div class="resultados direcciones" role="group" aria-label="Direcciones sugeridas">${lista.map((d) => html`<button type="button" key=${d.id} class="resultado" onClick=${() => elige(d)}><span><b>${d.calle}</b><small>${[d.zona, !d.zona.endsWith(d.provincia) && d.provincia].filter(Boolean).join(', ')}</small></span></button>`)}<small class="flojo">Direcciones de CartoCiudad, © IGN, CC BY 4.0</small></div>`}
    ${nota && html`<p class="flojo">${nota}</p>`}
    ${!lista.length && html`<${Campo} titulo="Piso, puerta e indicaciones" nota="opcional"><input maxlength="120" placeholder="3.º B, timbre de Ana" value=${extra} onInput=${(e) => ponExtra(e.target.value)}/><//>`}
    <p class="flojo">Tus invitados verán la dirección escrita y un botón para abrirla en Google Maps.</p>
    ${v.trim() && !lista.length && html`<a class="boton chico claro" href=${enMaps(v)} target="_blank" rel="noopener">Comprobar en Maps</a>`}</div>`;
}
const Llegar = ({ j }) => j.mapa && html`<a class="llegar" href=${enMaps(j.mapa)} target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z" fill="#E63B24"/><circle cx="12" cy="9.5" r="2.7" fill="#fff"/></svg><span><b>Cómo llegar</b><small>${[esTexto(j.mapa) ? j.mapa : 'Abrir en Google Maps', j.lugar].filter(Boolean).join('. ')}</small></span></a>`;

async function compartir(texto, url, titulo, ok = 'Copiado. Pégalo en el grupo.') {
  if (navigator.share) { try { await navigator.share({ title: titulo, text: texto, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await copiar(url ? `${texto} ${url}` : texto, ok);
}
async function copiar(t, ok = 'Copiado') {
  try { await navigator.clipboard.writeText(t); aviso(ok); } catch { aviso('No he podido copiar. Mantén pulsado el texto para copiarlo.', true); }
}

const Dibujo = ({ id }) => html`<span class="dibujo" dangerouslySetInnerHTML=${{ __html: svg(id) }}></span>`;
// El plato es también un disco: asoma por detrás y, cuando suena, gira.
function Disco({ p, codigo, girando, abre, sorpresa, clase = '' }) {
  // null: aún no ha llegado. false: no la hay o no se ha podido cargar.
  const [foto, setFoto] = useState(p.foto ? null : false);
  useEffect(() => { let v = true; setFoto(p.foto ? null : false); if (p.foto) verFoto(codigo, p.foto).then((d) => v && setFoto(d || false)).catch(() => v && setFoto(false)); return () => { v = false; }; }, [p.foto]);
  // Al servirlo se levanta la campana. Si debajo hay una foto, espera a tenerla.
  const campana = abre && (p.foto ? sorpresa && p.destapado : seDestapa(p)); const espera = campana && foto === null;
  return html`<div class=${cx('disco', clase, girando && 'gira', campana && !espera && 'destapa')} aria-hidden="true">
    ${p.cancion && html`<div class="vinilo"><i style=${p.cancion.portada ? `background-image:url("${p.cancion.portada}")` : ''}></i></div>`}
    <div class="plato"><div class="comida" style=${foto && !campana ? `background-image:url("${foto}")` : ''}>${foto ? campana && html`<span class="dibujo de-foto" style=${`background-image:url("${foto}")`}></span>` : !espera && html`<${Dibujo} id=${dibujoDelPlato(p)}/>`}</div>${campana && html`<div class="tapa"><${Dibujo} id="campana"/></div>`}</div></div>`;
}
const Cancion = ({ c }) => c && html`<p class="cancion"><span aria-hidden="true">♪</span> ${[c.titulo || 'Canción sin título', c.artista].filter(Boolean).join(', ')}</p>`;
// El avatar del perfil o, mientras no lo haya, uno al azar que siempre es el mismo para esa persona
const cara = (c) => c.avatar || '~' + c.id;
const autorDe = (j, p) => (p.autor ? j.comensales.find((c) => c.id === p.autor) : null);

// Con «Sorpresa al final» no se dice quién ha traído ya su plato: justo después del aviso delataría al autor. Solo cuántos.
const apuntados = (j, que = '') => { const n = conPlato(j); return n ? `${n} de ${j.comensales.length}${que} ya ${n === 1 ? 'ha' : 'han'} apuntado su plato` : 'Todavía nadie ha apuntado su plato'; };
const secreto = (j) => j.autoria !== 'nombre' && j.estado !== 'terminada';
const conPlato = (j) => j.con_plato ?? j.comensales.filter((c) => c.platos).length;

// Una jornada empezada se quita solo de la lista propia. Sin 007 en la base (yo.conserva) se borraría para todos
const conserva = () => !!cuenta.miCuenta()?.conserva;
const QUITAR = (casa, estado) => `¿Quitar la jornada de tu lista? ${casa && estado === 'directo' ? 'Se dará por terminada. ' : ''}Los demás la conservan, pero tú perderás el recuerdo.`;
function Quitar({ j, accion, casa }) {
  const solo = conserva() && !esDemo(j.codigo) && ['directo', 'terminada'].includes(j.estado); if (!solo && !casa) return null;
  return html`<${Boton} clase="texto" hacer=${async () => { if (await pregunta(solo ? QUITAR(casa, j.estado) : '¿Borrar la jornada para todos? No se puede recuperar.', solo ? 'Quitarla' : undefined)) { await accion('borrar'); olvidar(j.codigo); cuenta.refresca().catch(() => {}); ir(''); } }}>${solo ? 'Quitar de mis jornadas' : 'Borrar la jornada'}<//>`;
}

// ══════════ PORTADA ══════════
function Portada({ yo }) {
  const mias = [...(yo?.jornadas || []), ...(hayServidor ? [] : misJornadas())]; const dentro = yo || !hayServidor; const [cod, setCod] = useState('');
  const abrir = (e) => { e.preventDefault(); const c = (cod.match(/#\/j\/([a-z0-9]+)/i)?.[1] || cod).trim().toLowerCase(); if (/^[a-z0-9]{6,20}$/.test(c)) ir('j/' + c); else aviso('Ese enlace no parece de una jornada.', true); };
  return html`<main class="portada">
    <div class="arriba"><a class="ayuda" href="#/guia"><i aria-hidden="true">?</i>Cómo funciona</a>${yo && html`<a class="mi-cuenta" href="#/cuenta" aria-label="Tu cuenta">${yo.avatar && html`<${Mochuelin} de=${yo.avatar}/>`}<span>${yo.nombre}</span></a>`}</div>
    <div class="escena"><${Mochuelin} animo="feliz" clase="grande" alt="Mochuelín, un mochuelo con gorro de cocinero"/>
      <span class="nota n1" aria-hidden="true">♪</span><span class="nota n2" aria-hidden="true">♫</span><span class="nota n3" aria-hidden="true">♪</span></div>
    <h1>Mochuelín</h1>
    <p class="lema">Cada amigo trae un plato. Cada plato trae su canción.</p>
    ${dentro ? html`<button class="boton gordo" onClick=${() => ir('nueva')}>Montar una jornada</button>` : html`<${Acceso}/>`}
    ${yo && html`<form class="codigo" onSubmit=${abrir}><input aria-label="Enlace o código de invitación" placeholder="Pega tu invitación" value=${cod} onInput=${(e) => setCod(e.target.value)}/><button class="boton claro">Entrar</button></form>`}
    ${!hayServidor && html`<p class="flojo">Versión de prueba: tus invitados son de mentira y todo se queda en este móvil.</p>`}
    ${mias.length > 0 && html`<section class="mias"><h2>Tus jornadas</h2>${mias.map((m) => html`<div class="mia-fila" key=${m.codigo}><a class="mia" href=${'#/j/' + m.codigo}>
      <${Mochuelin} de=${m.anfitrion ? 'chef' : 'camarero'}/><span><b>${m.nombre}</b><small>${[m.fecha && fechaLarga(m.fecha), m.anfitrion ? 'eres anfitrión' : 'invitado', m.codigo.startsWith('prueba') && 'de prueba'].filter(Boolean).join(' · ')}</small></span></a>${yo?.conserva && (m.estado === 'terminada' || (m.estado === 'directo' && m.anfitrion)) && html`<button class="quitar" aria-label=${`Quitar ${m.nombre} de mis jornadas`} onClick=${() => intenta(async () => { if (!await pregunta(QUITAR(m.anfitrion, m.estado), 'Quitarla')) return; await api(m.codigo).accion(m.codigo, llave(m.codigo), 'borrar'); olvidar(m.codigo); await cuenta.refresca(); })}>✕</button>`}</div>`)}</section>`}
    <p class="legal"><a href="#/privacidad">Privacidad</a> · <a href="#/condiciones">Condiciones</a></p>
  </main>`;
}

// ══════════ CREAR ══════════
function Reglas({ d, set }) {
  return html`<${Opciones} titulo="¿Se sabe de quién es cada plato?" valor=${d.autoria} cambia=${(v) => set({ autoria: v })} lista=${[
      ['final', 'Sorpresa al final', 'Anónimos hasta el podio. Entonces salen los nombres, para todos'], ['nombre', 'Sí, desde el principio']]}/>
    <${Interruptor} si=${d.votaciones} cambia=${(v) => set({ votaciones: v })} titulo="Concurso con votaciones" nota="Cada plato recibe de 1 a 5 estrellas Mochuelín"/>
    ${d.votaciones && html`<${Interruptor} si=${d.votos_anonimos} cambia=${(v) => set({ votos_anonimos: v })} titulo="Votos secretos" nota=${d.votos_anonimos ? 'Nadie sabrá quién votó qué' : 'Al final se ve quién votó qué'}/>`}
    <${Interruptor} si=${d.un_plato} cambia=${(v) => set({ un_plato: v })} titulo="Un solo plato por persona" nota=${d.un_plato ? null : 'Ahora cada uno trae los que quiera'}/>
    <${Opciones} titulo="¿Quién ordena el menú?" valor=${d.orden_modo} cambia=${(v) => set({ orden_modo: v })} lista=${[
      ['sistema', 'Mochuelín', 'De lo fresco a lo potente, y el dulce al final'], ['anfitrion', 'El anfitrión', 'Mochuelín propone y tú mueves']]}/>`;
}
function Crear() {
  const [paso, setPaso] = useState(0); const [n, setN] = useState('');
  const [d, setD] = useState({ nombre: '', anfitrion: cuenta.miCuenta()?.nombre || '', fecha: '', lugar: '', mapa: '', comensales: [], autoria: 'final', votaciones: true, votos_anonimos: true, un_plato: false, orden_modo: 'sistema' });
  const set = (x) => setD((a) => ({ ...a, ...x }));
  const sumar = () => { const t = n.trim(); if (!t) return true; if ([d.anfitrion, ...d.comensales].some((c) => c.trim().toLowerCase() === t.toLowerCase())) { aviso('Ese nombre ya está en la mesa.', true); return false; } set({ comensales: [...d.comensales, t] }); setN(''); return true; };
  const sigue = (e) => { e?.preventDefault(); setPaso(paso + 1); scrollTo(0, 0); };
  const crear = async () => {
    const r = await api().crear({ ...d, fecha: new Date(d.fecha).toISOString() });
    if (esDemo(r.codigo)) recordar(r.codigo, r.token, r.jornada); else cuenta.refresca().catch(() => {}); guarda.pon('recien', r.codigo); ir('j/' + r.codigo);
  };
  return html`<${Barra} volver=${() => { if (!paso) return ir(''); setPaso(paso - 1); scrollTo(0, 0); }} texto=${paso ? 'Atrás' : 'Inicio'}>${paso > 0 && html`<button type="button" class="atras" onClick=${async () => { if (await pregunta('¿Salir sin guardar la jornada?', 'Salir')) ir(''); }}>Salir</button>`}<//><main class="crear">
    <${Mochuelin} animo=${['normal', 'sorpresa', 'feliz'][paso]} clase="guia"/>
    <div key=${paso} class="paso">
    ${paso === 0 && html`<form onSubmit=${sigue}><h1>¿Qué celebramos?</h1>
      <${Campo} titulo="Nombre de la jornada"><input required maxlength="60" placeholder="La noche del mochuelo" value=${d.nombre} onInput=${(e) => set({ nombre: e.target.value })}/><//>
      <${Campo} titulo="Tu nombre" nota="eres el anfitrión"><input required maxlength="30" autocomplete="given-name" value=${d.anfitrion} onInput=${(e) => set({ anfitrion: e.target.value })}/><//>
      <${Campo} titulo="Día y hora"><input required type="datetime-local" value=${d.fecha} onInput=${(e) => set({ fecha: e.target.value })}/><//>
      <${Ubicacion} v=${d.mapa} pon=${(v) => set({ mapa: v })} extra=${d.lugar} ponExtra=${(v) => set({ lugar: v })}/>
      <button class="boton gordo">Siguiente</button></form>`}
    ${paso === 1 && html`<form onSubmit=${(e) => { e.preventDefault(); sumar(); }}><h1>¿Quién se sienta a la mesa?</h1>
      <div class="sumar"><input aria-label="Nombre del comensal" maxlength="30" placeholder="Nombre" value=${n} onInput=${(e) => setN(e.target.value)}/><button class="boton">Añadir</button></div>
      <ul class="buhos"><li><${Mochuelin} de=${cuenta.miCuenta()?.avatar}/><span>${d.anfitrion}</span><small>anfitrión</small></li>
        ${d.comensales.map((c, i) => html`<li key=${c} class="entra"><${Mochuelin} de=${'~' + c}/><span>${c}</span><button type="button" class="quitar" aria-label=${'Quitar a ' + c} onClick=${() => set({ comensales: d.comensales.filter((x) => x !== c) })}>✕</button></li>`)}</ul>
      <p class="flojo">Si falta alguien, podrá apuntarse solo desde la invitación.</p>
      <button type="button" class="boton gordo" onClick=${() => sumar() && sigue()}>Siguiente</button></form>`}
    ${paso === 2 && html`<div><h1>Las reglas de la casa</h1><${Reglas} d=${d} set=${set}/><${Boton} clase="gordo" hacer=${crear}>Poner la mesa<//></div>`}
    </div></main>`;
}

// ══════════ ¿QUIÉN ERES? ══════════
function Invitacion({ j, entrar }) {
  const yo = cuenta.miCuenta(); const mio = yo && j.comensales.find((c) => !c.vinculado && c.nombre.toLowerCase() === yo.nombre.toLowerCase());
  const [quien, setQuien] = useState(mio || null); const [nuevo, setNuevo] = useState(null);
  const ok = async (c, n) => { const r = await api(j.codigo).entrar(j.codigo, c, n); cuenta.refresca().catch(() => {}); entrar(r.jornada); };
  const casa = j.comensales.find((c) => c.anfitrion);
  return html`<${Barra}/><${Empujones} callado=${!yo}/><main class="invitacion"><p class="flojo">${casa.nombre} te invita a</p><h1>${j.nombre}</h1>
    <p class="cuando">${[j.fecha && `${fechaLarga(j.fecha)}, ${hora(j.fecha)}`].filter(Boolean).join(' · ')}</p>
    ${!yo ? html`<${Acceso} titulo="Entra para sentarte" nota="Crea tu cuenta y elige tu sitio en la mesa."/><${Ayuda} rol="invitado"/>` : html`<h2>¿Quién eres?</h2>
    <ul class="buhos elegir">${j.comensales.map((c) => html`<li key=${c.id}><button disabled=${c.vinculado} class=${quien?.id === c.id ? 'on' : ''} onClick=${() => { setQuien(c); setNuevo(null); }}>
      <${Mochuelin} de=${cara(c)} animo=${quien?.id === c.id ? 'feliz' : c.vinculado ? 'dormido' : 'normal'}/><span>${c.nombre}</span>${c.vinculado && html`<small>ya está dentro</small>`}</button></li>`)}
      <li><button class=${nuevo !== null ? 'on' : ''} onClick=${() => { setNuevo(yo?.nombre || ''); setQuien(null); }}><b class="mas" aria-hidden="true">+</b><span>No estoy</span></button></li></ul>
    ${nuevo !== null && html`<${Campo} titulo="¿Cómo te llamas?"><input maxlength="30" ref=${(n) => n && !n.dataset.f && (n.dataset.f = 1, n.focus())} value=${nuevo} onInput=${(e) => setNuevo(e.target.value)}/><//>`}
    ${(quien || nuevo !== null) && html`<div class="pie"><${Boton} clase="gordo" disabled=${!quien && !nuevo.trim()} hacer=${() => ok(quien?.id ?? null, quien ? null : nuevo)}>${quien ? `Soy ${quien.nombre}` : 'Sentarme a la mesa'}<//></div>`}
    <p class="flojo">Si tu nombre ya está cogido, pide a ${casa.nombre} que lo libere.</p>`}</main>`;
}

// ══════════ EDITOR DE PLATO ══════════
function ElegirDibujo({ tipo, puesto, pon, cerrar }) {
  const lado = tipo === 'postre' ? 2 : 1; const todos = Object.entries(DIBUJOS);
  const grupos = [...CATEGORIAS[tipo].map(([k, , t]) => [t, todos.filter(([, d]) => d[lado] === k)]), [tipo === 'postre' ? 'De los principales' : 'De los postres', todos.filter(([, d]) => !d[lado])]].filter(([, l]) => l.length);
  return html`<${Hoja} titulo="Elige el dibujo" cerrar=${cerrar}><button type="button" class="boton claro" onClick=${() => { pon(null); cerrar(); }}>Que lo elija Mochuelín</button>
    ${grupos.map(([t, l]) => html`<section key=${t}><h3>${t}</h3><div class="dibujos">${l.map(([id, d]) => html`<button type="button" key=${id} aria-pressed=${puesto === id} class=${puesto === id ? 'on' : ''} onClick=${() => { pon(id); cerrar(); }}><${Dibujo} id=${id}/><small>${d[0]}</small></button>`)}</div></section>`)}<//>`;
}
function EditarPlato({ j, plato, cerrar, accion }) {
  const [d, setD] = useState(() => ({ tipo: 'principal', titulo: '', como_comer: '', cancion: null, peticion: '', ...plato }));
  const [dib, setDib] = useState(() => { const x = plato && partes(plato.categoria).dib; return x === 'campana' && !dibujoDe(plato.tipo, plato.titulo) ? null : x; }); const [elige, setElige] = useState(false); const [otro, setOtro] = useState('');
  const [foto, setFoto] = useState(undefined); const [vieja, setVieja] = useState(null); const [pide, setPide] = useState(!!plato?.peticion);
  useEffect(() => { if (plato?.foto) verFoto(j.codigo, plato.foto).then(setVieja).catch(() => {}); }, []);
  const set = (x) => setD((a) => ({ ...a, ...x }));
  // Mientras no se elija a mano, la clase sale del nombre del plato
  const [suya, setSuya] = useState(plato?.clase || undefined); const clase = suya === undefined ? conocida(d.titulo) : suya;
  // El sitio en el menú sale de la clase. Un plato ya apuntado conserva el suyo mientras no cambie de clase.
  const sigue = plato && plato.tipo === d.tipo && (clase || null) === (plato.clase || null); const cat = sigue ? partes(plato.categoria).cat : sitio(d.tipo, clase || (otro && claseDe(otro)), d.titulo);
  // Si el nombre no dice qué es, el dibujo tampoco: una campana, para no dar pistas a la mesa
  const sale = dib || dibujoDe(d.tipo, d.titulo) || 'campana'; const enMenu = dib || sale === 'campana' ? cat + ':' + sale : cat;
  const imagenes = foto !== undefined ? foto : vieja;
  const ojo = alergiasEnTexto(j, j.yo);
  const guardar = async () => {
    if (!d.titulo.trim()) return aviso('Ponle nombre a tu plato.', true);
    const es = clase || (j.con_clases && claseDe(otro));
    if (j.con_clases && !es && (!plato || plato.clase)) return aviso('Di qué plato es.', true);
    const mal = j.con_clases && await repetida(j.codigo, { clase: es, titulo: d.titulo }, plato); if (mal) return aviso(`${yaHay(mal)} Elige otro plato.`, true);
    if (!plato && ojo && !await pregunta(`Ten en cuenta a tu mesa. ${ojo}. ¿Has comprobado tu plato?`, 'Sí, llevarlo')) return;
    const r = await accion('plato_guardar', { ...(plato && { id: plato.id }), tipo: d.tipo, titulo: d.titulo, ...(j.con_clases && { clase: es }), como_comer: d.como_comer, categoria: enMenu, cancion: d.cancion, peticion: pide ? d.peticion : null, ...(foto !== undefined && { foto }) });
    if (r) { aviso(plato ? 'Plato actualizado' : '¡Plato a la mesa!'); cerrar(); }
  };
  return html`<${Hoja} titulo=${plato ? 'Tu plato' : 'Nuevo plato'} cerrar=${cerrar}><${AlergiasMesa} j=${j} menos=${j.yo}/>
    <div class="dos">${[['principal', '🍽️', 'Plato principal'], ['postre', '🍰', 'Postre']].map(([v, e, t]) => html`<button type="button" aria-pressed=${d.tipo === v} class=${d.tipo === v ? 'on' : ''} onClick=${() => set({ tipo: v })}><i>${e}</i>${t}</button>`)}</div>
    <${Campo} titulo="¿Cómo se llama?" nota="obligatorio"><input maxlength="80" placeholder="Mejillón sobre puré de coliflor" value=${d.titulo} onInput=${(e) => set({ titulo: e.target.value })}/><small>La mesa ve el nombre desde ahora. Puede ser misterioso: «El capricho de Leo».</small><//>
    ${j.con_clases && html`<${ElegirClase} codigo=${j.codigo} rev=${j.rev} tipo=${d.tipo} titulo=${d.titulo} clase=${clase} sola=${suya === undefined} plato=${plato} pon=${setSuya} texto=${otro} ponTexto=${setOtro}/>`}
    ${elige && html`<${ElegirDibujo} tipo=${d.tipo} puesto=${sale} pon=${setDib} cerrar=${() => setElige(false)}/>`}
    <${ElegirCancion} j=${j} c=${d.cancion} pon=${(c) => set({ cancion: c })}/>
    <h3 class="tramo">Si quieres, añade</h3>
    <div class="foto-campo">${imagenes ? html`<div class="foto-vista"><img src=${imagenes} alt="Foto de tu plato"/><button type="button" class="boton claro" onClick=${() => setFoto(null)}>Quitar foto</button></div>`
      : html`<label class="foto-pon"><input type="file" accept="image/*" onChange=${async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) await intenta(async () => setFoto(await encoger(f))); }}/><span aria-hidden="true">📷</span> Una foto <small>${secreto(j) ? 'Es sorpresa: la mesa la verá cuando se sirva' : 'La mesa la verá desde ahora'}</small></label>`}</div>
    <${Campo} titulo="¿Cómo se come?"><textarea maxlength="280" rows="3" placeholder="De un solo bocado, para fundir la suavidad del puré con la intensidad del mejillón" value=${d.como_comer || ''} onInput=${(e) => set({ como_comer: e.target.value })}/><small>${secreto(j) ? 'Es sorpresa: la mesa lo leerá cuando se sirva' : 'La mesa lo lee desde ahora'}</small><//>
    <${Interruptor} si=${pide} cambia=${setPide} titulo="Necesito algo del anfitrión" nota="Horno, microondas, una fuente, platos…"/>
    ${pide && html`<${Campo} titulo="¿Qué necesitas?"><input maxlength="200" placeholder="Un golpe de horno, 5 minutos" value=${d.peticion || ''} onInput=${(e) => set({ peticion: e.target.value })}/><//>`}
    ${d.titulo.trim() && html`<section class="asi"><h3>Así lo verá la mesa</h3><div class="tarjeta"><div class="plato"><div class="comida" style=${imagenes && !secreto(j) ? `background-image:url("${imagenes}")` : ''}>${imagenes ? secreto(j) && html`<${Dibujo} id="campana"/>` : html`<${Dibujo} id=${sale}/>`}</div></div>
        <div class="cuerpo"><h3>${d.titulo}</h3>${d.como_comer && !secreto(j) && html`<p>${d.como_comer}</p>`}<${Cancion} c=${d.cancion}/>${!secreto(j) && html`<p class="autor">de ${j.comensales.find((c) => c.id === j.yo)?.nombre}</p>`}</div></div>
      <p class="flojo">${[imagenes ? secreto(j) && 'Tu foto espera bajo la campana hasta que se sirva.' : sale === 'campana' && 'Nadie sabrá qué hay bajo la campana hasta que se sirva.', secreto(j) && d.como_comer && 'Cómo se come lo leerán cuando se sirva.', secreto(j) && 'Tu nombre no sale hasta el final.'].filter(Boolean).join(' ')}</p>
      ${!imagenes && html`<button type="button" class="boton chico claro" onClick=${() => setElige(true)}>Cambiar el dibujo</button>`}</section>`}
    <div class="acciones"><${Boton} clase="gordo" hacer=${guardar}>${plato ? 'Guardar' : 'Llevar este plato'}<//>
    ${plato && html`<${Boton} clase="texto" hacer=${async () => { if (await pregunta('¿Quitar este plato del menú?') && await accion('plato_borrar', { id: plato.id })) cerrar(); }}>Quitar el plato<//>`}</div><//>`;
}
function ElegirCancion({ j, c, pon }) {
  const [t, setT] = useState(''); const [lista, setLista] = useState(null); const [mira, setMira] = useState(false);
  const enlace = async (id) => { setMira(true); const x = await intenta(() => musica.deEnlace(j.codigo, id)); setMira(false); if (x) { pon(x); setT(''); setLista(null); } };
  const busca = async () => { if (mira || t.trim().length < 2) return; const id = musica.idDe(t); if (id) return enlace(id); setMira(true); const l = await intenta(() => musica.buscar(j.codigo, t)); setMira(false); if (l) setLista(l); };
  if (c) return html`<div class="cancion-bloque"><b>Su canción</b><div class="cancion-puesta"><div class="vinilo mini"><i style=${c.portada ? `background-image:url("${c.portada}")` : ''}></i></div>
    <div><input aria-label="Título de la canción" maxlength="120" placeholder="Título de la canción" value=${c.titulo} onInput=${(e) => pon({ ...c, titulo: e.target.value })}/>
      <input class="artista" aria-label="Artista" maxlength="80" placeholder="Artista" value=${c.artista} onInput=${(e) => pon({ ...c, artista: e.target.value })}/></div>
    <button type="button" class="quitar" aria-label="Cambiar la canción" onClick=${() => pon(null)}>✕</button></div><p class="flojo">Así saldrá en la carta. Puedes retocarlo.</p></div>`;
  return html`<div class="cancion-bloque"><b id="busca-t">Su canción</b><div class="sumar"><input type="search" enterkeyhint="search" aria-labelledby="busca-t" maxlength="300" placeholder="Canción o artista" value=${t}
      onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); busca(); } }}
      onInput=${(e) => { const v = e.target.value; setT(v); const id = musica.idDe(v); if (id) enlace(id); }}/><button type="button" class="boton" disabled=${mira || t.trim().length < 2} onClick=${busca}>Buscar</button></div>
    ${mira && html`<div class="buscando"><div class="vinilo mini"><i></i></div><span>Rebuscando entre los discos…</span></div>`}
    ${!mira && lista && !lista.length && html`<p class="flojo">No sale nada. Prueba con el artista y el título.</p>`}
    ${!mira && lista?.length > 0 && html`<p class="flojo">Resultados de YouTube</p><div class="resultados">${lista.map((x) => html`<button type="button" key=${x.yt} class="resultado" onClick=${() => { pon(musica.aCancion(x)); setLista(null); setT(''); }}><img src=${x.portada} alt="" loading="lazy"/><span><b>${x.titulo}</b><small>${x.canal}</small></span></button>`)}</div>`}
    ${!lista && !mira && html`<p class="flojo">Se verá el título, pero no sonará hasta que se sirva tu plato. También vale un enlace de YouTube, y puedes ponerla más tarde.</p>`}</div>`;
}

// ══════════ PIEZAS DE LA JORNADA ══════════
function TarjetaPlato({ j, p, n, editar, mover, i, total }) {
  const a = autorDe(j, p);
  return html`<li class="tarjeta" key=${p.id}>
    ${n && html`<span class="numero" aria-hidden="true">${n}</span>`}<${Disco} p=${p} codigo=${j.codigo}/>
    <div class="cuerpo"><h3>${p.titulo}</h3>${p.como_comer && html`<p>${p.como_comer}</p>`}<${Cancion} c=${p.cancion}/>
      ${(p.mio || a) && html`<p class="autor">${p.mio ? 'Tu plato' : 'de ' + a.nombre}</p>`}
      ${p.mio && p.peticion && html`<p class=${'peticion ' + p.peticion_estado}><b>${{ pendiente: 'Esperando respuesta', ok: 'Concedido', problema: 'Hay un problema' }[p.peticion_estado]}:</b> ${p.peticion}${p.peticion_respuesta && html`<br/>«${p.peticion_respuesta}»`}</p>`}
      ${p.mio && editar && html`<button class="boton chico claro" onClick=${() => editar(p)}>Editar</button>`}</div>
    ${mover && html`<div class="mover"><button aria-label=${'Subir ' + p.titulo} disabled=${i === 0} onClick=${() => mover(i, -1)}>▲</button><button aria-label=${'Bajar ' + p.titulo} disabled=${i === total - 1} onClick=${() => mover(i, 1)}>▼</button></div>`}</li>`;
}
function Peticiones({ j, accion }) {
  const pend = j.platos.filter((p) => p.peticion && p.peticion_estado === 'pendiente'); const hechas = j.platos.filter((p) => p.peticion && p.peticion_estado !== 'pendiente');
  const [no, setNo] = useState(null); const [t, setT] = useState('');
  if (!pend.length && !hechas.length) return null;
  return html`<section class="pedidos"><h2>Te piden</h2>
    ${pend.map((p) => html`<div class="pedido" key=${p.id}><p><b>${p.peticion}</b><small>para «${p.titulo}»${autorDe(j, p) ? ', de ' + autorDe(j, p).nombre : ''}</small></p>
      ${no === p.id ? html`<form onSubmit=${(e) => { e.preventDefault(); intenta(async () => { if (await accion('peticion_responder', { id: p.id, ok: false, respuesta: t })) { setNo(null); setT(''); } }); }}><input aria-label="Cuál es el problema" maxlength="200" required placeholder="¿Por qué no se puede?" value=${t} onInput=${(e) => setT(e.target.value)}/><button class="boton chico">Enviar</button></form>`
        : html`<div class="fila"><${Boton} clase="chico verde" hacer=${() => accion('peticion_responder', { id: p.id, ok: true })}>Sin problema<//><button class="boton chico claro" onClick=${() => setNo(p.id)}>Hay un problema</button></div>`}</div>`)}
    ${hechas.length > 0 && html`<details><summary>${plural(hechas.length, 'respondida', 'respondidas')}</summary><ul>${hechas.map((p) => html`<li>${p.peticion_estado === 'ok' ? '✓' : '✕'} ${p.peticion} <small>${p.titulo}</small> <button class="enlace" onClick=${() => intenta(async () => { if (p.peticion_estado !== 'ok') return accion('peticion_responder', { id: p.id, ok: true }); const r = await pregunta(`¿Qué problema hay con «${p.peticion}»?`, 'Enviar', 'Cuéntaselo'); return r && accion('peticion_responder', { id: p.id, ok: false, respuesta: r }); })}>cambiar</button></li>`)}</ul></details>`}</section>`;
}
const enlaceInv = (j) => `${location.origin}${location.pathname}#/j/${j.codigo}`;
function Invitar({ j, cerrar }) {
  const qr = useMemo(() => { const q = qrcode(0, 'M'); q.addData(enlaceInv(j)); q.make(); return q.createSvgTag({ scalable: true, margin: 2 }); }, []);
  return html`<${Hoja} titulo="Invita a la mesa" cerrar=${cerrar}>${esDemo(j.codigo) ? html`<div class="centro"><${Mochuelin} animo="sorpresa" clase="guia"/><p>Esta jornada es de prueba y vive solo en este móvil. Tus amigos de mentira se apuntan solos.</p></div>` : html`
    <p>Mándalo al grupo. Cada uno toca su nombre y ya está dentro.</p><div class="qr" dangerouslySetInnerHTML=${{ __html: qr }}></div>
    <${Boton} clase="gordo" hacer=${() => { apuntar('invita', j.codigo); return compartir(`Te invito a «${j.nombre}». Elige quién eres, apunta tu plato y ponle canción:`, enlaceInv(j), j.nombre); }}>Compartir invitación<//>
    <${Boton} clase="texto" hacer=${() => copiar(enlaceInv(j), 'Enlace copiado')}>Copiar enlace<//>`}<//>`;
}
function Mesa({ j, yo, accion, invitar }) {
  const [n, setN] = useState(''); const [ab, setAb] = useState(null); const c = ab && j.comensales.find((x) => x.id === ab); const calla = secreto(j);
  return html`<section><h2>La mesa</h2>${calla && html`<p class="flojo sorpresa">${apuntados(j, ' comensales')}.<span>🤫 Quién ha hecho cada plato se descubre al final.</span></p>`}<ul class="buhos">${j.comensales.map((x) => { const cuerpo = html`<${Mochuelin} de=${cara(x)} animo=${!x.vinculado ? 'dormido' : !calla && x.platos ? 'feliz' : 'normal'}/><span>${x.nombre}</span>
      <small>${x.anfitrion && 'anfitrión, '}${x.id === yo.id ? 'eres tú' : !x.vinculado ? 'aún no ha entrado' : calla ? 'en la mesa' : x.platos ? 'trae ' + plural(x.platos, 'plato', 'platos') : 'pensando plato'}</small>`;
      return html`<li key=${x.id}>${yo.anfitrion && !x.anfitrion ? html`<button onClick=${() => setAb(x.id)}>${cuerpo}</button>` : cuerpo}</li>`; })}</ul>
    <button class="boton gordo" onClick=${invitar}>Invitar</button>
    ${!yo.anfitrion && j.avisos && ['abierta', 'cerrada'].includes(j.estado) && html`<${Boton} clase="texto" hacer=${async () => {
      const motivo = await pregunta(`¿Causar baja? Dejas la mesa${yo.platos ? ' y se eliminan tus platos y canciones' : ''}. El motivo lo verán todos.`, 'Causar baja', 'Motivo, por ejemplo: me toca trabajar'); if (!motivo) return;
      await accion('baja', { motivo }); olvidar(j.codigo); cuenta.refresca().catch(() => {}); aviso('Te has dado de baja. ¡Te echaremos de menos!'); ir(''); }}>No puedo ir: causar baja<//>`}
    ${yo.anfitrion && html`<form class="sumar" onSubmit=${(e) => { e.preventDefault(); intenta(async () => (await accion('comensal_nuevo', { nombre: n })) && setN('')); }}><input aria-label="Añadir comensal" required maxlength="30" placeholder="Añadir a alguien" value=${n} onInput=${(e) => setN(e.target.value)}/><button class="boton claro">Añadir</button></form>`}
    ${c && html`<${Hoja} titulo=${c.nombre} cerrar=${() => setAb(null)}><div class="centro"><${Mochuelin} de=${cara(c)} clase="guia"/></div>
      ${c.vinculado && html`<p>Si alguien ha cogido este nombre por error, libéralo para que lo elija otra persona. Sus platos se quedan.</p><${Boton} clase="gordo" hacer=${async () => { if (await accion('comensal_liberar', { id: c.id })) setAb(null); }}>Liberar su nombre<//>`}
      ${j.estado === 'abierta' && html`<${Boton} clase="texto" hacer=${async () => { if (await pregunta(`¿Quitar a ${c.nombre}? También se borra lo que haya apuntado.`) && await accion('comensal_quitar', { id: c.id })) setAb(null); }}>Quitar de la mesa<//>`}<//>`}</section>`;
}
function Despensa({ j, yo, accion }) {
  const [t, setT] = useState('');
  return html`<section><h2>La despensa</h2><p class="flojo">Bebida, hielo, picoteo… Suma a la mesa, pero no entra en el concurso.</p>
    ${j.estado !== 'terminada' && html`<form class="sumar" onSubmit=${(e) => { e.preventDefault(); intenta(async () => (await accion('aporte_nuevo', { texto: t })) && setT('')); }}><input aria-label="Qué traes" required maxlength="80" placeholder="6 cervezas" value=${t} onInput=${(e) => setT(e.target.value)}/><button class="boton">Traigo esto</button></form>`}
    ${!j.aportes.length && html`<div class="vacio"><${Mochuelin} animo="dormido"/><p>La despensa está vacía.</p></div>`}
    <ul class="aportes">${j.aportes.map((a) => { const c = j.comensales.find((x) => x.id === a.comensal); return html`<li key=${a.id} class="entra"><i style=${`background:${PLUMAS[avatar(cara(c)).pluma][0]}`}>${c.nombre[0].toUpperCase()}</i><span><b>${a.texto}</b><small>${c.nombre}</small></span>
      ${(c.id === yo.id || yo.anfitrion) && j.estado !== 'terminada' && html`<button class="quitar" aria-label=${'Quitar ' + a.texto} onClick=${() => intenta(() => accion('aporte_borrar', { id: a.id }))}>✕</button>`}</li>`; })}</ul></section>`;
}
function Ajustes({ j, accion, cerrar }) {
  const local = (f) => { if (!f) return ''; const d = new Date(f); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  const [d, setD] = useState({ nombre: j.nombre, fecha: local(j.fecha), mapa: j.mapa || j.lugar || '', lugar: j.mapa ? j.lugar || '' : '', autoria: j.autoria === 'nombre' ? 'nombre' : 'final', votaciones: j.votaciones, votos_anonimos: j.votos_anonimos, un_plato: j.un_plato, orden_modo: j.orden_modo });
  const set = (x) => setD((a) => ({ ...a, ...x })); const fijo = ['directo', 'terminada'].includes(j.estado);
  return html`<${Hoja} titulo="Ajustes" cerrar=${cerrar}>${!fijo && html`<${Campo} titulo="Nombre"><input maxlength="60" value=${d.nombre} onInput=${(e) => set({ nombre: e.target.value })}/><//>
    <${Campo} titulo="Día y hora"><input type="datetime-local" value=${d.fecha} onInput=${(e) => set({ fecha: e.target.value })}/><//>
    <${Ubicacion} v=${d.mapa} pon=${(v) => set({ mapa: v })} extra=${d.lugar} ponExtra=${(v) => set({ lugar: v })}/><${Reglas} d=${d} set=${set}/><${Boton} clase="gordo" hacer=${async () => { if (!d.fecha) return aviso('Pon el día y la hora.', true); if (!d.mapa.trim()) return aviso('Escribe la dirección.', true); if (await accion('ajustes', { ...d, fecha: new Date(d.fecha).toISOString() })) { aviso('Guardado'); cerrar(); } }}>Guardar<//>`}
    <${Quitar} j=${j} accion=${accion} casa/><//>`;
}

// ══════════ CARTA ══════════
const Lienzo = ({ j, id, formato, escala, clase }) => {
  const r = useRef(); const firma = JSON.stringify([j.nombre, j.fecha, j.estado, j.autoria, j.platos.map((p) => [p.id, p.autor, p.destapado])]);
  useEffect(() => { let v = true; dibujar(j, id, formato, escala).then((l) => { if (v && r.current) r.current.replaceChildren(...l); }); return () => { v = false; }; }, [firma, id, formato]);
  return html`<div ref=${r} class=${'lienzo ' + (clase || '')} role="img" aria-label=${'Carta con la plantilla ' + plantilla(id).nombre}></div>`;
};
function Carta({ j, yo, accion }) {
  const [ver, setVer] = useState(false); const nombre = j.nombre.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/ +/g, '-').toLowerCase() || 'carta';
  const uno = useMemo(() => ({ ...j, platos: j.platos }), [j.rev]);
  return html`<section class="carta"><h2>La carta</h2>
    <button class="carta-ver" onClick=${() => setVer(true)} aria-label="Ver la carta en grande"><${Lienzo} j=${uno} id=${j.plantilla} formato=${j.formato} escala=${0.6}/></button>
    ${yo.anfitrion && html`<div class="formatos" role="group" aria-label="Formato">${Object.entries(FORMATOS).map(([k, [t]]) => html`<button aria-pressed=${j.formato === k} class=${j.formato === k ? 'on' : ''} onClick=${() => intenta(() => accion('carta', { formato: k }))}>${t}</button>`)}</div>
      ${[['A todo color', (t) => !t.bn], ['Para impresora en blanco y negro', (t) => t.bn]].map(([g, si]) => html`<h3>${g}</h3><div class="plantillas" role="group" aria-label=${'Plantillas: ' + g}>${PLANTILLAS.filter(si).map((t) => html`<button key=${t.id} aria-pressed=${j.plantilla === t.id} class=${j.plantilla === t.id ? 'on' : ''} onClick=${() => intenta(() => accion('carta', { plantilla: t.id }))}><${Lienzo} j=${uno} id=${t.id} formato="a4" escala=${0.2}/><span>${t.nombre}</span></button>`)}</div>`)}`}
    <div class="fila"><${Boton} hacer=${async () => { if (await entregar(await pdf(j, j.plantilla, j.formato), nombre + '.pdf')) apuntar('carta_pdf', j.codigo); }}>Descargar PDF<//><${Boton} clase="claro" hacer=${async () => { if (await entregar(await imagen(j, j.plantilla, j.formato), nombre + '.png')) apuntar('carta_imagen', j.codigo); }}>Como imagen<//></div>
    ${ver && html`<${Hoja} titulo=${j.nombre} clase="ancha" cerrar=${() => setVer(false)}><${Lienzo} j=${uno} id=${j.plantilla} formato=${j.formato} escala=${1}/><//>`}</section>`;
}
// Solo al terminar: antes y durante la cena las canciones son sorpresa y las pone el anfitrión con cada plato
function Musica({ j }) {
  const con = j.platos.filter((p) => p.cancion); const suenan = con.filter((p) => p.cancion.yt); const [desde, setDesde] = useState(null); const [sola, setSola] = useState(false); const caja = useRef();
  const pon = (p, una) => { apuntar('banda_sonora', j.codigo); setDesde(p.id); setSola(una); setTimeout(() => caja.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); };
  if (!con.length) return null; const ids = desde && suenan.slice(suenan.findIndex((p) => p.id === desde)).map((p) => p.cancion.yt);
  return html`<section class="musica"><h2>La banda sonora</h2><p class="flojo">Las canciones de la noche, en el orden del menú.${suenan.length ? ' Toca una para escucharla.' : ''}</p>
    ${desde && html`<div ref=${caja}><${Reproductor} key=${desde + sola} ids=${sola ? ids.slice(0, 1) : ids}/></div>`}
    ${suenan.length > 1 && html`<button class="boton" onClick=${() => pon(suenan[0], false)}>▶ Escuchar todo seguido</button>`}
    <ol>${con.map((p) => { const dentro = html`<div class="vinilo mini"><i style=${p.cancion.portada ? `background-image:url("${p.cancion.portada}")` : ''}></i></div><span><b>${p.cancion.titulo || 'Canción sin título'}</b><small>${[p.cancion.artista, 'con ' + p.titulo].filter(Boolean).join(' · ')}</small></span>`;
      return html`<li key=${p.id}>${p.cancion.yt ? html`<button type="button" class=${cx('pista', sola && desde === p.id && 'on')} onClick=${() => pon(p, true)}>${dentro}<i class="play" aria-label="Escuchar">▶</i></button>` : dentro}</li>`; })}</ol></section>`;
}

// ══════════ FASES ══════════
const preguntado = new Set();
function Preparando({ j, yo, accion, seccion, pon }) {
  const [tab, setTab] = useState(SECCIONES.includes(seccion) ? seccion : 'menu');
  useEffect(() => { if (!SECCIONES.includes(seccion)) return; atiende(j.codigo); setTab(seccion); scrollTo(0, 0); }, [seccion]);
  const [ed, setEd] = useState(null); const [inv, setInv] = useState(() => { const r = guarda.lee('recien') === j.codigo && !esDemo(j.codigo); if (r) guarda.pon('recien', null); return r; });
  const mios = j.platos.filter((p) => p.mio); const cerrada = j.estado === 'cerrada'; const han = conPlato(j); const faltan = j.comensales.length - han;
  const pend = yo.anfitrion ? j.platos.filter((p) => p.peticion_estado === 'pendiente').length : 0;
  const mover = (i, s) => { const o = j.platos.map((p) => p.id); [o[i], o[i + s]] = [o[i + s], o[i]]; intenta(() => accion('ordenar', { orden: o })); };
  const cerrar = async () => {
    if (faltan > 0 && !await pregunta(`${secreto(j) ? `Aún ${faltan === 1 ? 'falta 1 persona' : `faltan ${faltan} personas`} por apuntar su plato` : `Aún no han apuntado su plato: ${y(j.comensales.filter((c) => !c.platos).map((c) => c.nombre))}`}. ¿Cerrar el menú igualmente?`)) return;
    if (pend && !await pregunta(`Tienes ${plural(pend, 'petición', 'peticiones')} sin responder. ¿Cerrar igualmente?`)) return;
    await accion('cerrar', { orden: ordenar(j.platos).map((p) => p.id) }); scrollTo(0, 0);
  };
  // Cuántos han entrado y no tienen plato: solo el número, nunca quiénes
  const avisables = !cerrada && j.recordar?.faltan || 0; const hace = j.recordar?.ultimo && Date.now() - new Date(j.recordar.ultimo) < 6 * 36e5;
  const recordar = async () => { if (!await pregunta(`${avisables === 1 ? 'Le llegará un aviso a la persona que ha entrado y aún no tiene' : `Les llegará un aviso a las ${avisables} personas que han entrado y aún no tienen`} plato. ¿Lo envío?`, 'Enviar aviso')) return; const r = await api(j.codigo).recordar(j.codigo, llave(j.codigo)); pon(r); aviso(`Aviso enviado a ${plural(r.recordados, 'persona', 'personas')}`); };
  const grupo = (t) => j.platos.filter((p) => p.tipo === t); const mueve = cerrada && yo.anfitrion && j.orden_modo === 'anfitrion' ? mover : null;
  // Se pregunta una vez al llegar; si no se contesta queda el botón en el menú
  const [al, setAl] = useState(false); const falta = !!j.alergias && !j.alergias_dicho;
  useEffect(() => { if (!falta || preguntado.has(j.codigo)) return; const t = setInterval(() => { if (document.hidden || document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea, select')) return; clearInterval(t); preguntado.add(j.codigo); setAl(true); }, 500); return () => clearInterval(t); }, [falta]);
  const alergias = j.alergias && html`<${AlergiasMesa} j=${j}><button class=${falta ? 'boton claro' : 'boton texto'} onClick=${() => setAl(true)}>${falta ? '¿Alergias? Avisa a tu mesa' : j.alergias.some((a) => a.comensal === yo.id) ? 'Cambiar las mías' : 'Tengo alguna alergia'}</button><//>`;
  return html`<main class="jornada">
    ${tab === 'menu' && html`<${Llegar} j=${j}/>${alergias}${yo.anfitrion && html`<${Peticiones} j=${j} accion=${accion}/>`}
      ${!cerrada && html`<section><h2>El menú se está cocinando</h2>
        <div class="avance"><i style=${`width:${100 * han / j.comensales.length}%`}></i><span>${apuntados(j)}</span></div>
        ${avisables > 0 && (hace ? html`<p class="flojo centro">🔔 Aviso enviado ${cuando(j.recordar.ultimo).toLowerCase()}. Puedes repetirlo pasadas 6 horas.</p>` : html`<${Boton} clase="claro" hacer=${recordar}>🔔 Recordar a quien falta<//>`)}
        ${(!j.un_plato || !mios.length) && html`<button class="boton gordo" onClick=${() => setEd({})}>${mios.length ? 'Añadir otro plato' : 'Añadir mi plato'}</button>`}
        ${!j.platos.length ? html`<div class="vacio"><${Mochuelin} animo="sorpresa"/><p>Todavía no hay nada en el fuego. ¿Empiezas tú?</p></div>` : html`<ul class="platos">${[...mios, ...j.platos.filter((p) => !p.mio)].map((p) => html`<${TarjetaPlato} key=${p.id} j=${j} p=${p} editar=${setEd}/>`)}</ul>`}
        ${yo.anfitrion && j.platos.length > 0 && html`<div class="cierre"><p>¿Estamos todos? Al cerrar, ${j.orden_modo === 'sistema' ? 'Mochuelín ordena los platos' : 'ordenas los platos'} y eliges la carta.</p><${Boton} clase="gordo noche" hacer=${cerrar}>Cerrar el menú<//></div>`}</section>`}
      ${cerrada && html`<section><h2>El menú está servido</h2><p class="flojo">${j.orden_modo === 'sistema' ? 'Orden de Mochuelín: de lo fresco a lo potente, y el dulce al final.' : yo.anfitrion ? 'Mueve los platos con las flechas.' : 'Orden elegido por el anfitrión.'}</p>
        <ul class="platos ordenados">${j.platos.map((p, i) => html`<${TarjetaPlato} key=${p.id} j=${j} p=${p} n=${i + 1} i=${i} total=${j.platos.length} mover=${mueve}/>`)}</ul></section>
        <${Carta} j=${j} yo=${yo} accion=${accion}/>
        ${j.platos.some((p) => p.cancion) && html`<p class="flojo sorpresa">🤫 Las canciones son sorpresa: sonarán al servir cada plato. Al terminar podréis escucharlas todas.</p>`}
        ${yo.anfitrion ? html`<div class="cierre"><p>Pulsa cuando estéis todos sentados.</p><${Boton} clase="gordo noche" hacer=${async () => { await accion('empezar'); scrollTo(0, 0); }}>¡Que empiece la jornada!<//><${Boton} clase="texto" hacer=${async () => await pregunta('Se reabre el menú para cambiar platos y se pierde el orden actual. ¿Seguro?') && accion('reabrir')}>Reabrir el menú<//></div>`
          : html`<div class="vacio"><${Mochuelin} animo="feliz"/><p>Todo listo. Cuando el anfitrión empiece, esta pantalla cobra vida.</p></div>`}`}`}
    ${tab === 'mesa' && html`${alergias}<${Mesa} j=${j} yo=${yo} accion=${accion} invitar=${() => setInv(true)}/>`}
    ${tab === 'despensa' && html`<${Despensa} j=${j} yo=${yo} accion=${accion}/>`}
    <${Ayuda} rol=${yo.anfitrion ? 'anfitrion' : 'invitado'}/>
    <nav class="tabs" aria-label="Secciones">${[['menu', '🍽️', 'Menú', pend], ['mesa', '🦉', 'Mesa', 0], ['despensa', '🍷', 'Despensa', 0]].map(([k, e, t, b]) => html`<button aria-current=${tab === k ? 'page' : null} class=${tab === k ? 'on' : ''} onClick=${() => { setTab(k); scrollTo(0, 0); }}><i aria-hidden="true">${e}</i>${t}${b > 0 && html`<b class="globo" aria-label=${b + ' pendientes'}>${b}</b>`}</button>`)}</nav>
    ${ed && html`<${EditarPlato} j=${j} plato=${ed.id ? ed : null} cerrar=${() => setEd(null)} accion=${accion}/>`}${inv && html`<${Invitar} j=${j} cerrar=${() => setInv(false)}/>`}${al && html`<${MisAlergias} codigo=${j.codigo} hecho=${pon} cerrar=${() => setAl(false)}/>`}</main>`;
}

function Directo({ j, yo, accion, recuerdo }) {
  const [suena, setSuena] = useState(false);
  const i = j.platos.findIndex((p) => p.id === j.plato_actual); const p = j.platos[i]; const sig = j.platos[i + 1];
  useEffect(() => { let l; const pide = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then((x) => { l = x; }).catch(() => {}); pide(); document.addEventListener('visibilitychange', pide); return () => { document.removeEventListener('visibilitychange', pide); l?.release(); }; }, []);
  const servir = async (q) => { await accion('servir', { id: q.id }); scrollTo(0, 0); };
  const votan = p ? j.comensales.filter((c) => c.vinculado).length - 1 : 0; const a = p && autorDe(j, p);
  const especiales = j.votaciones && !esDemo(j.codigo);
  const seguir = async () => { if (j.votaciones && p && !p.n_votos && !await pregunta('Este plato no tiene votos. ¿Seguimos igualmente?')) return; if (sig) await servir(sig);
    else if (especiales) { if (await pregunta('¿Abrir las votaciones especiales? Las estrellas de los platos ya no se podrán cambiar.', 'Abrirlas')) { await accion('terminar'); await recuerdo('paso', { a: 'premios' }); } }
    else if (await pregunta('¿Terminar la jornada y descubrir el resultado?')) await accion('terminar'); };
  if (!p) return html`<main class="directo inicio"><${Mochuelin} animo="feliz" clase="grande"/><h1>Se abre el telón</h1><p>${plural(j.platos.length, 'plato', 'platos')}, ${plural(j.platos.filter((x) => x.cancion).length, 'canción', 'canciones')} y mucha hambre.</p>
    ${yo.anfitrion ? html`<${Boton} clase="gordo" hacer=${() => servir(j.platos[0])}>Sacar el primer plato<//>` : html`<p class="flojo">Esperando al primer plato…</p>`}</main>`;
  return html`<main class="directo"><ol class="progreso" aria-label=${`Plato ${i + 1} de ${j.platos.length}`}>${j.platos.map((x, k) => html`<li class=${k < i ? 'hecho' : k === i ? 'ahora' : ''}></li>`)}</ol>
    <article key=${p.id} class="servido"><p class="ordinal">${p.tipo === 'postre' ? 'Postre' : 'Plato'} ${i + 1} de ${j.platos.length}</p><${Disco} p=${p} codigo=${j.codigo} abre sorpresa=${j.autoria !== 'nombre'} girando=${!yo.anfitrion || !p.cancion?.yt || suena} clase="enorme"/>
      <h1>${p.titulo}</h1>${(a || p.mio) && html`<p class="autor">${p.mio ? 'Es el tuyo. Pon cara de póker.' : 'de ' + a.nombre}</p>`}${p.como_comer && html`<p class="como">${p.como_comer}</p>`}<${Cancion} c=${p.cancion}/></article><${AlergiasMesa} j=${j} titulo="Antes de servir"/>
    ${yo.anfitrion && p.cancion && (p.cancion.yt ? html`<${Reproductor} key=${p.id} ids=${[p.cancion.yt]} estado=${setSuena}/>` : esDemo(j.codigo) ? html`<p class="flojo">Canción de mentira: en una jornada real se pone aquí.</p>` : null)}
    ${j.votando && html`<section class="urna"><h2>¿Cuántas estrellas Mochuelín?</h2>${p.mio ? html`<p>No vale votarse a uno mismo.</p>` : html`<${Votar} key=${p.id} valor=${p.mi_voto} votar=${(e) => intenta(() => accion('votar', { id: p.id, estrellas: e }))}/>`}
      <p class="cuenta">${p.n_votos >= votan ? '¡Han votado todos!' : `${p.n_votos} de ${votan} han votado`}</p></section>`}
    ${!j.votando && j.votaciones && !yo.anfitrion && html`<p class="flojo">${p.n_votos ? 'Votación cerrada. El resultado, al final.' : 'Come tranquilo. La votación se abre enseguida.'}</p>`}
    ${yo.anfitrion && html`<div class="mandos">${j.votaciones && (j.votando ? html`<${Boton} clase=${p.n_votos >= votan ? 'gordo' : 'claro'} hacer=${() => accion('cerrar_votos')}>Cerrar la votación<//>` : html`<${Boton} clase=${p.n_votos ? 'claro' : 'gordo'} hacer=${() => accion('abrir_votos')}>${p.n_votos ? 'Reabrir la votación' : 'Abrir la votación'}<//>`)}
      ${!j.votando && html`<${Boton} clase=${!j.votaciones || p.n_votos ? 'gordo' : 'claro'} hacer=${seguir}>${sig ? html`Siguiente: ${sig.titulo}` : especiales ? 'Votaciones especiales' : 'Terminar la jornada'}<//>`}</div>`}<${Ayuda} rol=${yo.anfitrion ? 'anfitrion' : 'invitado'}/></main>`;
}
function Confeti() {
  const r = useRef();
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const c = r.current, x = c.getContext('2d'); let id, t0; const W = (c.width = innerWidth), H = (c.height = innerHeight); const col = ['#FFCB1F', '#F2452E', '#2F8F83', '#FFB9CC', '#fff', '#4F6BD8'];
    const p = Array.from({ length: 130 }, (_, i) => ({ x: Math.random() * W, y: -Math.random() * H, v: 90 + Math.random() * 160, g: Math.random() * 6, w: 7 + Math.random() * 8, c: col[i % 6], pluma: i % 3 === 0 }));
    const f = (t) => { t0 ??= t; const s = (t - t0) / 1000; x.clearRect(0, 0, W, H); for (const q of p) { const yy = q.y + q.v * s; if (yy > H + 20) continue; x.save(); x.translate(q.x + Math.sin(s * 2 + q.g) * 26, yy); x.rotate(q.g + s * 2.4); x.fillStyle = q.c; if (q.pluma) { x.beginPath(); x.ellipse(0, 0, q.w * 1.3, q.w * 0.4, 0, 0, 7); x.fill(); } else x.fillRect(-q.w / 2, -q.w / 4, q.w, q.w / 2 * Math.abs(Math.cos(s * 5 + q.g)) + 1); x.restore(); } if (s < 14) id = requestAnimationFrame(f); else x.clearRect(0, 0, W, H); };
    const e = setTimeout(() => { id = requestAnimationFrame(f); }, 4200); return () => { clearTimeout(e); cancelAnimationFrame(id); };
  }, []);
  return html`<canvas ref=${r} class="confeti" aria-hidden="true"></canvas>`;
}
// Tras puntuar el último plato: votaciones especiales (premios) → entrega de premios y foto (foto) → recuerdo.
// En la base la jornada pasa a «terminada» al abrirlas. El resultado no se enseña hasta la entrega.
function Premios({ j, yo, recuerdo }) {
  const pueden = j.comensales.filter((c) => c.vinculado).length; const casa = j.comensales.find((c) => c.anfitrion);
  const lista = PREMIOS.map((p) => ({ ...p, ...j.premios.find((x) => x.id === p.id), platos: j.platos.filter((q) => p.id !== 'maridaje' || q.cancion) })).filter((p) => p.platos.length);
  const todos = lista.every((p) => p.n_votos >= pueden); const cerrar = async () => { if (!lista.some((p) => p.n_votos) && !await pregunta('Nadie ha votado todavía. ¿Seguimos sin premios especiales?')) return; if (lista.some((p) => p.n_votos) && !todos && !await pregunta('Aún faltan votos. ¿Pasamos ya a la entrega de premios?', 'Entregarlos')) return; await recuerdo('paso', { a: 'foto' }); };
  return html`<main class="final premios"><h1>Votaciones especiales</h1><p>Antes de los premios, elige un plato para cada premio. No vale votarse a uno mismo.</p>
    ${lista.map((p) => { const v = p.platos.filter((q) => !q.mio); return html`<section key=${p.id} class="premio"><header><${Medalla} id=${p.id}/><div><h2>${p.nombre}</h2><p>${p.nota}</p></div></header>
      ${v.length ? html`<div class="candidatos" role="radiogroup" aria-label=${p.nombre}>${v.map((q) => html`<button type="button" role="radio" key=${q.id} aria-checked=${p.mio === q.id} class=${p.mio === q.id ? 'on' : ''} onClick=${() => { navigator.vibrate?.(20); intenta(() => recuerdo('votar', { premio: p.id, plato: q.id })); }}><${Disco} p=${{ ...q, cancion: null }} codigo=${j.codigo}/><b>${q.titulo}</b>${p.id === 'maridaje' && html`<small>♪ ${q.cancion.titulo || 'Su canción'}</small>`}</button>`)}</div>` : html`<p class="flojo">Aquí solo compiten tus platos. Que decidan los demás.</p>`}
      <p class="cuenta">${p.n_votos >= pueden ? '¡Han votado todos!' : `${p.n_votos} de ${pueden} han votado`}</p></section>`; })}
    ${yo.anfitrion ? html`<div class="cierre pie-fijo"><${Boton} clase=${todos ? 'gordo' : 'gordo noche'} hacer=${cerrar}>Entrega de premios<//></div>` : html`<p class="flojo">Cuando hayáis votado, ${casa.nombre} abrirá la entrega de premios.</p>`}</main>`;
}
const Medalla = ({ id }) => html`<span class="medalla" dangerouslySetInnerHTML=${{ __html: medalla(id) }}></span>`;
function Ganadores({ j, lento }) {
  // En la entrega se descubren uno a uno cuando asoman en pantalla, después del podio
  const g = ganados(j); const r = useRef(); const [ya, setYa] = useState(!lento);
  useEffect(() => { if (ya || !r.current) return; let t; const nace = Date.now(); const o = new IntersectionObserver(([e]) => { clearTimeout(t); if (e.isIntersecting) t = setTimeout(() => setYa(true), Math.max(300, lento - (Date.now() - nace))); }, { threshold: 0.25 }); o.observe(r.current); return () => { clearTimeout(t); o.disconnect(); }; }, []);
  if (!g.length) return null;
  return html`<section ref=${r} class=${cx('ganadores', lento && (ya ? 'lento' : 'tapado'))}>${lento && html`<h2>Premios especiales</h2>`}${g.map((p, i) => html`<article key=${p.id} style=${`--i:${i}`}><${Medalla} id=${p.id}/><div><small style=${`color:${p.color}`}>${p.nombre}</small><b>${y(p.platos.map((q) => q.titulo))}</b><span>de ${y([...new Set(p.platos.map((q) => autorDe(j, q)?.nombre || 'alguien'))])}</span></div></article>`)}</section>`;
}
const FOTO_GRANDE = [[[1600, 0.82], [1400, 0.76], [1100, 0.7]], 850000];
function HacerFoto({ recuerdo, texto, clase = 'gordo' }) {
  const [sube, setSube] = useState(false);
  return html`<label class=${cx('boton', clase, 'de-foto', sube && 'subiendo')}><input type="file" accept="image/*" disabled=${sube} onChange=${async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setSube(true); await intenta(async () => recuerdo('foto', { foto: await encoger(f, ...FOTO_GRANDE) })); setSube(false); }}/>${sube ? 'Guardando la foto…' : texto}</label>`;
}
function useFotoRecuerdo(j) { const [f, setF] = useState(undefined); useEffect(() => { let v = true; setF(undefined); if (!j.foto_recuerdo) { setF(null); return; } verFoto(j.codigo, j.foto_recuerdo).then((d) => v && setF(d)).catch(() => v && setF(null)); return () => { v = false; }; }, [j.foto_recuerdo]); return f; }
const nombreDe = (j, p) => autorDe(j, p)?.nombre || (p.mio ? 'Tú' : 'Autor secreto');
function Podio({ j, cl }) {
  const orden = [cl[1], cl[0], cl[2]]; const gana = cl.filter((p) => p.puesto === 1); const nom = (p) => nombreDe(j, p);
  return html`<div class="podio">${orden.map((p) => p ? html`<div key=${p.id} class=${`cajon c${p.puesto}`}><div class="sube"><div class="gana">${p.autor ? html`<${Mochuelin} de=${cara(autorDe(j, p))} animo="feliz"/>` : html`<${Disco} p=${{ ...p, cancion: null }} codigo=${j.codigo}/>`}</div><b>${nom(p)}</b><small>${p.titulo}</small></div><div class="bloque"><strong>${p.puesto}º</strong></div></div>` : html`<div class="cajon"></div>`)}</div>
    <p class="veredicto">${gana.length > 1 ? html`Empate en lo más alto: <b>${y(gana.map((p) => `${p.titulo} (${nom(p)})`))}</b>` : html`Gana <b>${gana[0].titulo}</b>, de ${nom(gana[0])}`}</p>`;
}
function PasoFoto({ j, yo, recuerdo }) {
  const foto = useFotoRecuerdo(j); const casa = j.comensales.find((c) => c.anfitrion); const cl = useMemo(() => clasificar(j.platos), [j.rev]); const hayPodio = j.votaciones && cl.length > 0; const hay = hayPodio || ganados(j).length > 0;
  return html`<main class="final">${hay && html`<${Confeti}/>`}<h1>${hay ? 'Entrega de premios' : 'La foto recuerdo'}</h1>${hayPodio && html`<${Podio} j=${j} cl=${cl}/>`}<${Ganadores} j=${j} lento=${hayPodio ? 3800 : 600}/>
    <section class=${cx('hacer-foto', hay && 'despues')}>${hay && html`<h2>La foto recuerdo</h2>`}
      ${foto ? html`<div class="polaroid"><img src=${foto} alt="Foto recuerdo de la jornada"/><span>${j.nombre}</span></div>` : html`<${Mochuelin} animo="sorpresa" clase="guia"/>`}
      ${yo.anfitrion ? html`<p>${foto ? '¿Os gusta? Es la que irá en el recuerdo de todos.' : 'Juntaos todos y haz una foto. Irá en el recuerdo que se lleva cada uno.'}</p>
        ${foto ? html`<${Boton} clase="gordo" hacer=${() => recuerdo('paso', { a: 'recuerdo' })}>Crear el recuerdo<//><${HacerFoto} recuerdo=${recuerdo} texto="Repetir la foto" clase="claro"/>`
          : html`<${HacerFoto} recuerdo=${recuerdo} texto="📷 Hacer la foto"/><${Boton} clase="texto" hacer=${async () => { if (await pregunta('¿Crear el recuerdo sin foto? Podrás añadirla después.', 'Crear sin foto')) await recuerdo('paso', { a: 'recuerdo' }); }}>Seguir sin foto<//>`}`
        : html`<p>${foto ? `¡Qué guapos! ${casa.nombre} está a punto de crear el recuerdo.` : `¡Juntaos! ${casa.nombre} va a hacer la foto.`}</p>`}</section></main>`;
}
function ConRecuerdo({ j, yo, recuerdo }) {
  const foto = useFotoRecuerdo(j); if (foto === undefined) return html`<section class="recuerdo"><${Mochuelin} clase="guia"/><p>Buscando la foto…</p></section>`;
  return html`<${Recuerdo} j=${j} foto=${foto}/>${j.fin === 'recuerdo' && yo.anfitrion && html`<${HacerFoto} recuerdo=${recuerdo} texto=${foto ? 'Cambiar la foto' : 'Añadir la foto recuerdo'} clase="claro"/>`}`;
}
function Final({ j, yo, accion, recuerdo }) {
  const cl = useMemo(() => clasificar(j.platos), [j.rev]); const podio = cl.slice(0, 3); const nom = (p) => nombreDe(j, p);
  const antes = useRef(j.fin); useEffect(() => { if (antes.current !== j.fin) { antes.current = j.fin; scrollTo(0, 0); } }, [j.fin]);
  if (j.fin === 'premios') return html`<${Premios} j=${j} yo=${yo} recuerdo=${recuerdo}/>`;
  if (j.fin === 'foto') return html`<${PasoFoto} j=${j} yo=${yo} recuerdo=${recuerdo}/>`;
  const hayPodio = j.votaciones && cl.length > 0; const casa = j.comensales.find((c) => c.anfitrion);
  // Sin el paso guardado (base sin 005) o si el anfitrión lo dejó a medias hace días, el recuerdo sale igualmente
  const listo = j.fin !== 'podio' || Date.now() - new Date(j.fecha) > 2 * 864e5; const rec = listo && !esDemo(j.codigo) && html`<${ConRecuerdo} j=${j} yo=${yo} recuerdo=${recuerdo}/>${j.fin === 'recuerdo' && html`<${Musica} j=${j}/>`}`;
  // Solo se ve si las votaciones especiales no llegaron a abrirse (se fue la red): nadie ve el resultado antes de la entrega
  if (j.fin === 'podio' && j.votaciones && !listo) return html`<main class="final"><${Mochuelin} animo="sorpresa" clase="grande"/><h1>Votaciones especiales</h1>
    ${yo.anfitrion ? html`<p>Quedan tres premios por votar antes de la entrega.</p><${Boton} clase="gordo noche" hacer=${() => recuerdo('paso', { a: 'premios' })}>Abrir las votaciones<//><${Boton} clase="texto" hacer=${() => recuerdo('paso', { a: 'foto' })}>Ir directos a la entrega de premios<//>`
      : html`<p>No te vayas: ${casa.nombre} las abre enseguida.</p>`}</main>`;
  const sigue = j.fin === 'podio' && (yo.anfitrion ? html`<div class="cierre veredicto"><p>Queda la foto recuerdo, para que todos se lleven un buen recuerdo.</p><${Boton} clase="gordo noche" hacer=${() => recuerdo('paso', { a: 'foto' })}>Hacer la foto recuerdo<//></div>`
    : html`<p class="flojo veredicto">No te vayas: ${casa.nombre} va a abrir la foto recuerdo.</p>`);
  const pie = html`<${Carta} j=${j} yo=${yo} accion=${accion}/>${j.fin !== 'recuerdo' && html`<${Musica} j=${j}/>`}<button class="boton texto" onClick=${() => ir('nueva')}>Montar otra jornada</button>${j.fin === 'recuerdo' && html`<${Quitar} j=${j} accion=${accion} casa=${yo.anfitrion}/>`}`;
  if (!hayPodio) return html`<main class="final"><${Mochuelin} animo="feliz" clase="grande"/><h1>¡Qué noche!</h1><p>${plural(j.platos.length, 'plato', 'platos')} y ninguna sobra. Gracias por venir.</p>${sigue}${rec}${pie}</main>`;
  return html`<main class=${cx('final', j.fin === 'recuerdo' && 'quieto')}>${j.fin === 'recuerdo' ? rec : html`<${Confeti}/>`}<h1>Las estrellas Mochuelín</h1>
    <${Podio} j=${j} cl=${cl}/>
    ${sigue}<${Ganadores} j=${j}/>
    <section class="tabla"><h2>Todos los platos</h2><ol>${cl.map((p) => html`<li><span class="puesto">${p.puesto}</span><div><b>${p.titulo}</b><small>${nom(p)}</small><${Estrellas} n=${p.media}/> <em>${String(p.media).replace('.', ',')}</em>
      ${p.votos && html`<p class="votos">${p.votos.map((v) => `${j.comensales.find((c) => c.id === v.c)?.nombre} ${v.e}`).join(' · ')}</p>`}</div></li>`)}</ol></section>
    <${Boton} clase="gordo" hacer=${() => { apuntar('presume', j.codigo); return compartir(`«${j.nombre}» ya tiene podio:\n${podio.map((p) => `${['🥇', '🥈', '🥉'][p.puesto - 1]} ${p.titulo}, de ${nom(p)} (${String(p.media).replace('.', ',')})`).join('\n')}`); }}>Presumir del podio<//>
    ${j.fin !== 'recuerdo' && rec}${pie}</main>`;
}

// ══════════ JORNADA ══════════
const SECCIONES = ['menu', 'mesa', 'despensa'];
// Un aviso puede pedir una sección o la campanita. Al atenderlo se quita de la dirección para que el siguiente vuelva a funcionar.
// Las ventanas donde se está escribiendo no se cierran, para no perder el plato a medias
const atiende = (codigo) => { document.querySelectorAll('dialog[open]:not(:has(input, textarea)) .cerrar').forEach((b) => b.click()); history.replaceState(null, '', '#/j/' + codigo); dispatchEvent(new HashChangeEvent('hashchange', { oldURL: location.href, newURL: location.href })); };

const AVISOS = { entra: ['🦉', 'mesa'], baja: ['👋', 'mesa'], plato: ['🍽️', 'menu'], despensa: ['🍷', 'despensa'], peticion: ['🙋', 'menu'], respuesta: ['💬', 'menu'], alergia: ['⚠️', 'menu'], fecha: ['📅', 'menu'], recordatorio: ['⏰', 'menu'], recuerdo: ['📸'] };
const cuando = (f) => { const d = new Date(f), hoy = new Date().setHours(0, 0, 0, 0), dia = new Date(f).setHours(0, 0, 0, 0); return (dia === hoy ? 'Hoy' : Math.round((hoy - dia) / 864e5) === 1 ? 'Ayer' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })) + ', ' + hora(f); };
const leido = (j, a) => a.leido ?? a.id <= j.aviso_visto;
function Campana({ j, abre }) {
  const n = j.avisos.filter((a) => !leido(j, a)).length;
  return html`<button class=${cx('campana', n && 'suena')} aria-label=${n ? `Avisos, ${n} sin leer` : 'Avisos'} onClick=${abre}><svg key=${n} viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.2a6 6 0 0 1 6 6c0 5 2 6.600 2 7.300H4c0-.7 2-2.300 2-7.300a6 6 0 0 1 6-6Z"/><path d="M10 20a2.200 2.200 0 0 0 4 0"/></svg>${n > 0 && html`<b class="globo">${n > 9 ? '9+' : n}</b>`}</button>`;
}
// Se elimina deslizando a la izquierda. Con ratón o teclado sale una ✕
function Deslizable({ clase, quitar, children }) {
  const r = useRef(); const m = useRef({}).current;
  const pon = (x, suave) => { const n = r.current; n.style.transition = suave ? 'translate .2s' : 'none'; n.style.translate = x + 'px 0'; n.parentNode.classList.toggle('tirado', x < 0); };
  const fuera = async () => { pon(-r.current.offsetWidth - 20, true); await new Promise((ok) => setTimeout(ok, 200)); if (!await intenta(async () => { await quitar(); return true; }) && r.current) pon(0, true); };
  const baja = (e) => { if (e.pointerType === 'mouse') return; m.x = e.clientX; m.y = e.clientY; m.dx = 0; m.va = null; };
  const mueve = (e) => {
    if (m.x === undefined) return; const dx = e.clientX - m.x, dy = e.clientY - m.y;
    if (m.va === null && Math.hypot(dx, dy) > 8) { m.va = Math.abs(dx) > Math.abs(dy); if (m.va) r.current.setPointerCapture(e.pointerId); }
    if (m.va) { m.dx = Math.min(0, dx); pon(m.dx); }
  };
  const suelta = (e) => { if (m.x === undefined) return; m.x = undefined; if (!m.va) return; m.arrastro = Date.now(); if (e.type === 'pointerup' && m.dx < -90) fuera(); else pon(0, true); };
  return html`<li class=${clase}><span class="fondo" aria-hidden="true">Eliminar</span><div ref=${r} class="desliza" onPointerDown=${baja} onPointerMove=${mueve} onPointerUp=${suelta} onPointerCancel=${suelta}
    onClickCapture=${(e) => { if (Date.now() - (m.arrastro || 0) < 350) { e.stopPropagation(); e.preventDefault(); } }}>${children}<button class="quitar" aria-label="Eliminar este aviso" onClick=${fuera}>✕</button></div></li>`;
}
function ListaAvisos({ j, accion, avisos, cerrar }) {
  const mios = j.avisos_mios; const visto = useRef(j.aviso_visto); const ultimo = j.avisos[0]?.id || 0; const prepara = ['abierta', 'cerrada'].includes(j.estado); const nuevos = j.avisos.some((a) => !leido(j, a));
  // Sin 009 en la base no hay avisos sueltos: se dan por leídos al abrir
  useEffect(() => { if (!mios && ultimo > j.aviso_visto) accion('avisos_vistos', { id: ultimo }).catch(() => {}); }, [ultimo]);
  const abre = (a, va) => { if (mios && !leido(j, a)) avisos('leer', a.id).catch(() => {}); if (va && prepara) { cerrar(); ir(`j/${j.codigo}/${va}`); } };
  return html`<${Hoja} titulo="Avisos" cerrar=${cerrar}>${!j.avisos.length ? html`<div class="vacio"><${Mochuelin} animo="dormido"/><p>No tienes avisos. Aquí verás quién se une, los platos nuevos y todo lo que pase en la mesa.</p></div>`
    : html`${mios && html`<div class="avisos-todos"><${Boton} clase="texto" disabled=${!nuevos} hacer=${() => avisos('leer_todos', ultimo)}>Marcar todos leídos<//><${Boton} clase="texto" hacer=${async () => { if (await pregunta('¿Eliminar todos tus avisos de esta jornada? Los demás conservan los suyos.', 'Eliminarlos')) await avisos('quitar_todos', ultimo); }}>Eliminar todos<//></div>`}
    <ul class="avisos-mesa">${j.avisos.map((a) => { const [e, va] = AVISOS[a.tipo] || ['🔔']; const nuevo = mios ? !leido(j, a) : a.id > visto.current; const clase = nuevo ? 'nuevo' : '';
      const cuerpo = html`<button class="cuerpo" onClick=${() => abre(a, va)}><i aria-hidden="true">${e}</i><span><b>${a.texto}</b><small>${cuando(a.creado)}</small></span></button>`;
      return mios ? html`<${Deslizable} key=${a.id} clase=${clase} quitar=${() => avisos('quitar', a.id)}>${cuerpo}<//>` : html`<li key=${a.id} class=${clase}>${cuerpo}</li>`; })}</ul>
    ${mios && html`<p class="flojo solo-tactil">Desliza un aviso a la izquierda para eliminarlo.</p>`}`}<//>`;
}
function Jornada({ codigo, seccion }) {
  const [j, setJ] = useState(null); const [err, setErr] = useState(null); const [aj, setAj] = useState(false); const [av, setAv] = useState(false); const rev = useRef(null); const sinRed = useRef(0);
  // Una respuesta lenta nunca pisa a otra más nueva
  const pon = useCallback((d) => { if (d && !d.borrada && (d.invitacion || rev.current === null || d.rev >= rev.current)) { rev.current = d.invitacion ? null : d.rev; setJ(d); } }, []);
  useEffect(() => {
    let v = true, t; const vuelta = async () => {
      clearTimeout(t); let d; try { if (document.visibilityState === 'visible') { d = await api(codigo).ver(codigo, llave(codigo), rev.current); if (!v) return; if (d) pon(d); if (sinRed.current > 1) aviso('Conexión recuperada'); sinRed.current = 0; } }
      catch (e) { if (!v) return; if (e.nuestro) { setErr(e.message); return; } if (++sinRed.current === 2) aviso('Sin conexión. Lo sigo intentando.', true); }
      const vivo = ['directo', 'premios', 'foto'].includes(estado.current); t = setTimeout(vuelta, Math.min(20000, (esDemo(codigo) ? 700 : vivo ? 2500 : 6000) * (1 + sinRed.current))); };
    vuelta(); const vis = () => document.visibilityState === 'visible' && vuelta(); document.addEventListener('visibilitychange', vis);
    return () => { v = false; clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
  }, [codigo]);
  const estado = useRef(); estado.current = j?.estado === 'terminada' ? j.fin : j?.estado;
  useEffect(() => { document.body.dataset.fase = j && !j.invitacion ? (j.estado === 'directo' ? 'noche' : j.estado === 'terminada' ? 'fiesta' : 'dia') : 'dia'; if (j) document.title = j.nombre + ' · Mochuelín'; return () => { document.body.dataset.fase = 'dia'; document.title = 'Mochuelín · Cenas con banda sonora'; }; }, [j?.estado, j?.nombre]);
  useEffect(() => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--fondo').trim()); }, [j?.estado]);
  const accion = useCallback(async (a, d) => { const r = await api(codigo).accion(codigo, llave(codigo), a, d); pon(r); return r; }, [codigo]);
  const recuerdo = useCallback(async (a, d) => { const r = await api(codigo).recuerdo(codigo, llave(codigo), a, d); pon(r); return r; }, [codigo]);
  const hayAvisos = !!j?.avisos; useEffect(() => { if (seccion === 'avisos' && hayAvisos) { atiende(codigo); setAv(true); } }, [seccion, hayAvisos]);
  const avisos = useCallback(async (a, id) => { const r = await api(codigo).avisos(codigo, llave(codigo), a, id); pon(r); return r; }, [codigo]);
  if (err) return html`<${Barra}/><main class="nada"><${Mochuelin} animo="dormido" clase="grande"/><h1>${err}</h1><button class="boton" onClick=${() => { olvidar(codigo); cuenta.refresca().catch(() => {}); ir(''); }}>Volver al inicio</button></main>`;
  if (!j) return html`<${Barra}/><main class="nada"><${Mochuelin} animo="normal" clase="grande"/><p>Poniendo la mesa…</p></main>`;
  if (j.invitacion) return html`<${Invitacion} j=${j} entrar=${pon}/>`;
  const yo = j.comensales.find((c) => c.id === j.yo); const Fase = { abierta: Preparando, cerrada: Preparando, directo: Directo, terminada: Final }[j.estado];
  const dias = j.fecha && Math.ceil((new Date(j.fecha).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  return html`<header class="cabecera"><a href="#/" aria-label="Inicio">←</a><div><b class=${j.nombre.length > 22 ? 'largo' : ''}>${j.nombre}</b>${j.estado !== 'directo' && html`<small>${[j.fecha && `${fechaLarga(j.fecha)}, ${hora(j.fecha)}`, dias > 0 && j.estado !== 'terminada' && (dias === 1 ? '¡mañana!' : `faltan ${dias} días`), dias === 0 && j.fecha && '¡es hoy!'].filter(Boolean).join(' · ')}</small>`}</div>
    ${hayAvisos && html`<${Campana} j=${j} abre=${() => setAv(true)}/>`}${yo.anfitrion && html`<button aria-label="Ajustes" onClick=${() => setAj(true)}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></button>`}</header>${!esDemo(codigo) && html`<${Empujones} callado=${j.estado === 'directo'}/>`}
    <${Fase} key=${j.estado === 'cerrada' ? 'abierta' : j.estado} j=${j} yo=${yo} accion=${accion} recuerdo=${recuerdo} seccion=${seccion} pon=${pon}/>${aj && html`<${Ajustes} j=${j} accion=${accion} cerrar=${() => setAj(false)}/>`}${av && hayAvisos && html`<${ListaAvisos} j=${j} accion=${accion} avisos=${avisos} cerrar=${() => setAv(false)}/>`}`;
}

// ══════════ RUTAS ══════════
function App() {
  const [h, setH] = useState(location.hash);
  useEffect(() => { const f = () => { setH(location.hash); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [yo, setYo] = useState(cuenta.miCuenta()); useEffect(() => cuenta.alCambiar(setYo), []);
  useEffect(() => { if (!yo) return; const f = () => { if (!document.hidden) apuntarVisita(); }; f(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [yo?.email]);
  // la mesa se vuelve a pedir al entrar o salir de la cuenta
  const [, r, c, l, tok] = h.split('/'); const demo = r === 'j' && c && esDemo(c.toLowerCase());
  if (r === 'j' && l === 'llave' && tok) return html`<${Llave} codigo=${c} token=${tok}/>`;
  const falta = hayServidor && !yo; const pideCuenta = html`<${Barra}/><main><${Mochuelin} animo="feliz" clase="guia"/><${Acceso}/></main>`;
  return html`${r === 'privacidad' ? html`<${Privacidad}/>`
    : r === 'condiciones' ? html`<${Condiciones}/>`
    : r === 'j' && c ? html`<${Jornada} key=${c + (demo ? '' : yo?.email)} codigo=${c.toLowerCase()} seccion=${l}/>`
    : r === 'guia' ? html`<${Vuelve}/><main class="pagina-guia"><h1>Cómo funciona</h1><${Guia} rol=${yo?.jornadas?.length && yo.jornadas.every((x) => x.anfitrion) ? 'anfitrion' : 'invitado'}/></main>`
    : r === 'ejemplo' ? html`<${Ejemplo}/>`
    : r === 'nueva' ? (falta ? pideCuenta : html`<${Crear}/>`)
    : r === 'cuenta' ? (falta ? pideCuenta : html`<${MiCuenta} yo=${yo}/>`)
    : r === 'estadisticas' && yo?.admin ? html`<${Estadisticas}/>`
    : r === 'admin' && yo?.admin ? html`<${Admin}/>`
    : html`${hayServidor && html`<${Empujones}/>`}<${Portada} yo=${yo}/>`}<${Preguntas}/><${Avisos}/>`;
}
// Volver de las páginas legales: a la última pantalla de Mochuelín, o al inicio si se llegó desde un enlace
let antes = '';
addEventListener('hashchange', (e) => { const h = new URL(e.oldURL).hash; if (!/^#\/(privacidad|condiciones|guia)|\/llave\/|token=/.test(h)) antes = h; });
function Vuelve() {
  useLayoutEffect(() => { scrollTo({ top: 0, behavior: 'instant' }); }, []);
  return html`<${Barra} volver=${() => { location.hash = antes || '#/'; }} texto=${antes.length > 2 ? 'Volver' : 'Inicio'}/>`;
}
function Privacidad() {
  return html`<${Vuelve}/><main class="privacidad"><h1>Privacidad</h1>
    <p>Mochuelín es una aplicación gratuita y sin anuncios propios de Homerlin Studio SL. Para cualquier duda, escribe a través de <a href="https://homerlin.com">homerlin.com</a>.</p>
    <h2>Qué guardamos</h2><p><b>De tu cuenta:</b> tu correo, tu nombre y cuándo entraste por última vez. Si entras con Google, solo recibimos de Google tu correo y tu nombre. La contraseña se guarda cifrada y nadie puede leerla. El correo de confirmación se envía con Resend.</p>
    <p><b>De cada jornada:</b> nombres, platos, fotos, la foto recuerdo, canciones, aportaciones, votos y la dirección, si el anfitrión la pone. Lo ven las personas de esa mesa. Quien tiene la invitación ve antes de entrar el título, la fecha y los nombres.</p>
    <p><b>Tus alergias, solo si quieres decirlas:</b> son datos de salud y los guardamos únicamente con tu permiso expreso. Sirven para una sola cosa: que quien cocina en tu mesa lo sepa. Los ven, con tu nombre, las personas de las jornadas donde los confirmes, en la aplicación y en los avisos que reciben en el móvil. No los usamos para nada más ni los damos a nadie. Los cambias o los quitas cuando quieras en Tu cuenta, y con eso retiras tu permiso. Al terminar cada jornada se borran de ella y quedan solo en tu perfil.</p>
    <p><b>De los avisos:</b> si los activas, el identificador que tu navegador crea para poder enviártelos. Son recordatorios de tus jornadas, lo que pasa en ellas y, alguna vez, mensajes de Mochuelín. Los apagas cuando quieras en los ajustes del móvil. Si causas baja en una jornada, el motivo que escribas lo ve toda la mesa.</p>
    <p><b>De cómo se usa Mochuelín:</b> qué días entras y desde qué tipo de aparato, las jornadas que montas o a las que vas, y si compartes, abres o descargas la carta o el recuerdo. Lo usamos solo nosotros, como estadística, para mejorar Mochuelín y decidir su futuro. No entran ahí tus alergias, la dirección ni lo que escribes. Al borrar tu cuenta, lo que queda ya no lleva tu nombre.</p>
    <p>Todo está en Supabase, en la Unión Europea. En tu móvil se guarda tu sesión. No usamos cookies de publicidad ni de seguimiento, ni vendemos datos.</p>
    <h2>Borrar tus datos</h2><p>En Tu cuenta puedes borrar la cuenta entera al momento, con las jornadas que has montado y tus platos y votos en las demás. El anfitrión puede borrar una jornada desde Ajustes si aún no ha empezado. Las celebradas las quita cada uno de su lista, y se borran del todo cuando ya no las conserva nadie.</p>
    <h2>Direcciones</h2><p>Cuando el anfitrión escribe la dirección, el texto se envía a CartoCiudad, del Instituto Geográfico Nacional, para sugerir calles. No usamos la ubicación de tu móvil.</p>
    <h2>YouTube</h2><p>Las canciones se buscan y suenan con los servicios de la API de YouTube. Al buscar, enviamos a YouTube solo el texto de la búsqueda. Al poner un vídeo, YouTube recibe datos de tu móvil, como la dirección IP, y puede guardar información en él. No accedemos a tu cuenta de YouTube.</p>
    <p>Consulta también la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">política de privacidad de Google</a> y nuestras <a href="#/condiciones">condiciones del servicio</a>.</p></main>`;
}
function Condiciones() {
  return html`<${Vuelve}/><main class="privacidad"><h1>Condiciones del servicio</h1>
    <p>Mochuelín es una aplicación gratuita de Homerlin Studio SL para organizar cenas con platos y canciones entre amigos. Al crear una cuenta o usarla aceptas estas condiciones. Para cualquier duda, escribe a través de <a href="https://homerlin.com">homerlin.com</a>.</p>
    <h2>Tu cuenta</h2><p>Necesitas una cuenta para montar una jornada o unirte a ella. Usa un correo tuyo y guarda bien la contraseña. Debes tener al menos 14 años, o el permiso de tu madre, padre o tutor. Puedes borrar la cuenta cuando quieras en Tu cuenta.</p>
    <h2>Lo que publicas</h2><p>Los platos, fotos y textos que añades siguen siendo tuyos. Nos das permiso para guardarlos y enseñarlos a las personas de tu jornada, solo para que la aplicación funcione. Sube únicamente fotos y textos que puedas compartir.</p>
    <h2>Buen uso</h2><p>No uses Mochuelín para molestar a nadie, hacerte pasar por otra persona, publicar contenido ilegal, mandar publicidad ni intentar dañar el servicio. Podemos bloquear o borrar las cuentas que lo hagan.</p>
    <h2>La comida y las alergias son cosa vuestra</h2><p>Mochuelín es solo una herramienta para organizaros. Ni Mochuelín ni Homerlin Studio SL cocinan, venden, sirven, revisan ni recomiendan ningún alimento, y no participan en las jornadas. El anfitrión y los comensales son los únicos responsables de lo que compran, cocinan, conservan, sirven y comen.</p>
    <p>Los avisos de alergias los escribe cada persona y Mochuelín se limita a trasladarlos. No comprueba si son correctos o están completos, ni si un plato es apto, y un aviso puede no llegar o no leerse. Que no aparezca ninguna advertencia no significa que un plato sea seguro. Quien tenga una alergia, una intolerancia o cualquier condición de salud debe confirmarlo directamente con quien cocina antes de comer, también por las trazas.</p>
    <p>Al usar Mochuelín aceptas que Mochuelín y Homerlin Studio SL quedan total y expresamente exonerados de cualquier responsabilidad por lo que se cocina, se da de comer o se come en las jornadas. Esto incluye intoxicaciones, reacciones alérgicas, intolerancias, atragantamientos o cualquier otro daño relacionado con la comida o la bebida, y los descuidos de quienes participan. Si alguien se encuentra mal, llamad al 112.</p>
    <h2>Música</h2><p>Las canciones suenan con YouTube. Al usarlas aceptas las <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">condiciones de YouTube</a>. Un vídeo puede llevar anuncios o dejar de estar disponible.</p>
    <h2>El servicio</h2><p>Mochuelín es gratis y se ofrece tal como está. Hacemos lo posible para que funcione, pero puede fallar, cambiar o cerrarse. Nada de esto limita los derechos que la ley te da como consumidor.</p>
    <h2>Cambios y ley aplicable</h2><p>Si cambiamos algo importante de estas condiciones, lo avisaremos en la aplicación. Se aplica la ley española.</p>
    <p>Lee también cómo tratamos tus datos en <a href="#/privacidad">Privacidad</a>.</p><p class="flojo">Última actualización: 29 de diciembre de 2026.</p></main>`;
}
// Enlaces personales de antes de las cuentas: el sitio pasa a la cuenta de quien lo abre.
// Recuerdo de una jornada inventada, para enseñar cómo queda
function Ejemplo() {
  const [d, setD] = useState(null); useEffect(() => { intenta(async () => { const x = await import('./ejemplo.js'); setD({ j: x.EJEMPLO, foto: await x.fotoDeEjemplo() }); }); }, []);
  return html`<${Barra}/><main class="final"><p class="flojo">Recuerdo de ejemplo, con una jornada inventada</p>${d && html`<${Recuerdo} j=${d.j} foto=${d.foto} titulo=${d.j.nombre}/><${Musica} j=${d.j}/>`}</main>`;
}
function Llave({ codigo, token }) {
  useEffect(() => { recordar(codigo, token, { comensales: [] }); (async () => { if (sesion()) await cuenta.enCuenta('vincular', { codigo, token }).then(() => olvidar(codigo)); })().catch(() => {}).then(() => location.replace('#/j/' + codigo)); }, []);
  return html`<${Barra}/><main class="nada"><${Mochuelin} clase="grande"/><p>Abriendo…</p></main>`;
}

document.body.dataset.fase = 'dia';
if (hayServidor) {
  let mal = null;
  await cuenta.vueltaDeGoogle().catch((e) => { mal = e.message; });
  if (!cuenta.miCuenta()) await Promise.race([cuenta.refresca(), new Promise((_, no) => setTimeout(no, 6000))]).catch(() => { mal = 'No hay conexión. Prueba otra vez.'; });
  if (mal) setTimeout(() => aviso(mal, true), 300);
  cuenta.alDia()?.catch((e) => console.error(e));
}
render(html`<${App}/>`, document.getElementById('app'));
