// Pantallas de la cuenta: entrar, instalar, notificaciones, mi cuenta y administración.
import { MisAlergias } from './alergias.js';
import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { guarda } from './api.js';
import { Mochuelin, PLUMAS } from './mochuelin.js';
import { CATEGORIAS, avatar, alAzar } from './avatares.js';
import * as cuenta from './cuenta.js';
import { Barra, Boton, Hoja, Campo, Opciones, aviso, intenta, pregunta, ir, plural } from './piezas.js';

const ICONO_COMPARTIR = html`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#0A7AFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 6.5L12 3l4 3.5M7 10H5v11h14V10h-2"/></svg>`;
const ICONO_MAS = html`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#2A1533" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M12 8v8M8 12h8"/></svg>`;
const ICONO_G = html`<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z"/><path fill="#FBBC05" d="M10.5 28.6a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-5 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>`;

// ══════════ ENTRAR ══════════
function Clave({ titulo, v, pon, nueva, avisa }) {
  const [ver, setVer] = useState(false); const pega = nueva && cuenta.pegaDeClave(v); const mal = pega && (avisa || v.length > 0);
  return html`<div class="clave"><${Campo} titulo=${titulo}><input type=${ver ? 'text' : 'password'} autocomplete=${nueva ? 'new-password' : 'current-password'} autocapitalize="none" maxlength="200" value=${v} aria-describedby=${nueva ? 'pega' : null} aria-invalid=${!!mal} onInput=${(e) => pon(e.target.value)}/><//>
    <button type="button" class="ver" aria-pressed=${ver} onClick=${() => setVer(!ver)}>${ver ? 'Ocultar' : 'Ver'}</button>
    ${nueva && html`<p id="pega" class=${mal ? 'pega mal' : v ? 'pega bien' : 'pega'} aria-live="polite">${mal ? pega : v ? 'Vale, es buena.' : 'Al menos 8 caracteres. No hacen falta mayúsculas ni símbolos.'}</p>`}</div>`;
}
export function Acceso({ titulo, nota }) {
  const [conf, setConf] = useState(null); const [email, setEmail] = useState(guarda.lee('email', '')); const [modo, setModo] = useState(email ? 'entrar' : 'crear'); // crear · entrar · olvido · codigo
  const [tipo, setTipo] = useState('crear'); const [clave, setClave] = useState(''); const [codigo, setCodigo] = useState(''); const [nombre, setNombre] = useState(''); const [falta, setFalta] = useState(0); const [avisa, setAvisa] = useState(false); const [mandado, setMandado] = useState(true);
  useEffect(() => { cuenta.config().then(setConf).catch(() => {}); }, []);
  useEffect(() => { if (falta > 0) { const t = setTimeout(() => setFalta(falta - 1), 1000); return () => clearTimeout(t); } }, [falta]);
  const no = (m) => { setAvisa(true); throw Object.assign(new Error(m), { nuestro: true }); };
  const correoBien = () => /^\S+@\S+\.\S{2,}$/.test(email.trim()) || no('Escribe bien tu correo.');
  const claveBien = () => { const p = cuenta.pegaDeClave(clave); if (p) no(p); };
  const cambia = (m) => { setModo(m); setAvisa(false); };
  const pide = async () => {
    if (tipo === 'crear') await cuenta.alta(email, clave, nombre); else await cuenta.olvido(email);
    guarda.pon('email', email.trim()); setCodigo(''); setMandado(true); setFalta(60); cambia('codigo');
  };
  const hacer = {
    crear: async () => { if (!nombre.trim()) no('Escribe tu nombre.'); correoBien(); claveBien(); try { await pide(); } catch (e) { if (e.clave === 'existe') cambia('entrar'); throw e; } },
    entrar: async () => { correoBien(); if (!clave) no('Escribe tu contraseña.'); const c = await cuenta.entra(email, clave); guarda.pon('email', email.trim()); aviso(`Hola otra vez, ${c.nombre}`); },
    olvido: async () => { correoBien(); setClave(''); await pide(); },
    codigo: async () => { if (codigo.length !== 6) no('El código tiene 6 cifras.'); if (tipo === 'olvido') claveBien(); const c = await cuenta.confirma(email, codigo, tipo === 'olvido' ? clave : null); aviso(tipo === 'olvido' ? 'Contraseña cambiada' : `¡Qué bien que hayas venido, ${c.nombre}!`); },
  }[modo];
  const envia = (e) => e.preventDefault(); // Intro pulsa el botón de tipo submit, que ya hace el trabajo
  const elCorreo = html`<${Campo} titulo="Tu correo"><input type="email" name="email" autocomplete=${modo === 'olvido' ? 'email' : 'username'} autocapitalize="none" maxlength="200" placeholder="nombre@correo.es" value=${email} onInput=${(e) => setEmail(e.target.value)}/><//>`;
  if (modo === 'codigo') return html`<section class="acceso"><h2>${tipo === 'olvido' ? 'Contraseña nueva' : 'Confirma tu correo'}</h2><p>${mandado ? html`He mandado un código a <b>${email.trim()}</b>. Si no lo ves, busca en el correo no deseado. Los códigos anteriores ya no valen.` : html`Escribe el código que tienes para <b>${email.trim()}</b>.`}${tipo === 'crear' ? ' Solo te lo pido esta vez.' : ''}</p>
    <form onSubmit=${envia} novalidate><${Campo} titulo="Código de 6 cifras"><input class="cifras" inputmode="numeric" autocomplete="one-time-code" maxlength="6" value=${codigo} onInput=${(e) => setCodigo(e.target.value.replace(/\D/g, ''))}/><//>
      ${tipo === 'olvido' && html`<${Clave} titulo="Contraseña nueva" v=${clave} pon=${setClave} nueva avisa=${avisa}/>`}
      <${Boton} type="submit" clase="gordo" hacer=${hacer}>${tipo === 'olvido' ? 'Guardar y entrar' : 'Confirmar'}<//></form>
    <div class="fila centrada"><${Boton} clase="texto" disabled=${falta > 0} hacer=${pide}>${falta > 0 ? `Mandarlo otra vez en ${falta} s` : mandado ? 'Mandarlo otra vez' : 'Mandarme uno al correo'}<//><button class="boton texto" onClick=${() => cambia(tipo)}>Cambiar el correo</button></div></section>`;
  return html`<section class="acceso">${titulo && html`<h2>${titulo}</h2>`}${nota && html`<p>${nota}</p>`}
    ${modo === 'olvido' ? html`<h2>¿Has olvidado la contraseña?</h2><p>Te mando un código al correo para poner una nueva. Si ya tienes uno, no pidas otro: toca «Ya tengo un código».</p>`
      : html`<div class="pestanas" role="tablist">${[['crear', 'Crear cuenta'], ['entrar', 'Ya tengo cuenta']].map(([m, t]) => html`<button type="button" role="tab" aria-selected=${modo === m} class=${modo === m ? 'on' : ''} onClick=${() => { cambia(m); if (m === 'crear') setTipo('crear'); }}>${t}</button>`)}</div>
      ${conf?.google && html`<button class="boton gordo claro" onClick=${() => cuenta.aGoogle(conf.google)}>${ICONO_G} Seguir con Google</button><p class="o">o con tu correo</p>`}`}
    <form key=${modo} onSubmit=${envia} novalidate>
      ${modo === 'crear' && html`<${Campo} titulo="Tu nombre" nota="así te verán en la mesa"><input name="nombre" maxlength="30" autocomplete="given-name" value=${nombre} onInput=${(e) => setNombre(e.target.value)}/><//>`}
      ${elCorreo}
      ${modo !== 'olvido' && html`<${Clave} titulo="Contraseña" v=${clave} pon=${setClave} nueva=${modo === 'crear'} avisa=${avisa}/>`}
      <${Boton} type="submit" clase="gordo" hacer=${hacer}>${{ crear: 'Crear mi cuenta', entrar: 'Entrar', olvido: 'Mandarme el código' }[modo]}<//></form>
    ${modo === 'entrar' && html`<button class="boton texto" onClick=${() => { setTipo('olvido'); cambia('olvido'); }}>He olvidado la contraseña</button>`}
    ${modo === 'olvido' && html`<${Boton} clase="texto" hacer=${async () => { correoBien(); setClave(''); setCodigo(''); setMandado(false); cambia('codigo'); }}>Ya tengo un código<//>`}
    ${modo === 'olvido' && html`<button class="boton texto" onClick=${() => { setTipo('crear'); cambia('entrar'); }}>Volver</button>`}
    ${modo === 'crear' && html`<p class="flojo">Es gratis y sirve para montar tus propias jornadas.</p><p class="legal">Al crearla aceptas las <a href="#/condiciones">condiciones</a> y la <a href="#/privacidad">privacidad</a>.</p>`}</section>`;
}

// ══════════ INSTALAR ══════════
function Instalar({ cerrar }) {
  const [, pinta] = useState(0); useEffect(() => cuenta.alBoton(() => pinta((x) => x + 1)), []);
  const [hecho, setHecho] = useState(false);
  const copiar = async () => { await navigator.clipboard.writeText(location.href); aviso('Enlace copiado'); };
  const porque = html`<p><b>${cuenta.iOS ? 'Sin instalarla no puedo avisarte' : 'Instálala para no perderte los avisos'}</b> cuando un comensal te pida algo, cuando te respondan a ti o cuando se acerque la jornada.</p>`;
  const pasos = cuenta.dentroDeOtra ? html`<ol class="pasos"><li><span>Estás dentro de otra app. Copia este enlace.</span><${Boton} clase="chico claro" hacer=${copiar}>Copiar<//></li><li><span>Ábrelo en <b>${cuenta.iOS ? 'Safari' : 'Chrome'}</b> y sigue desde ahí.</span></li></ol>`
    : cuenta.iOS ? html`<ol class="pasos">
      <li><span>Toca <b>Compartir</b>${cuenta.otroNavegador ? ', junto a la dirección.' : '. Si no lo ves, toca antes los tres puntos junto a la dirección.'}</span><i>${ICONO_COMPARTIR}</i></li>
      <li><span>Baja y toca <b>Añadir a pantalla de inicio</b>. Quizá esté dentro de «Ver más».</span><i>${ICONO_MAS}</i></li>
      <li><span>Deja encendido <b>Abrir como app web</b>, si sale, y toca <b>Añadir</b>.</span><i class="palabra">Añadir</i></li>
      <li><span>Abre <b>Mochuelín</b> desde tu pantalla de inicio.</span><i><img src="icono-192.png" alt="" width="34" height="34"/></i></li></ol>`
      : cuenta.hayBoton() ? html`<${Boton} clase="gordo" hacer=${async () => { if (await cuenta.instala()) setHecho(true); }}>Instalar Mochuelín<//>`
        : html`<ol class="pasos"><li><span>Abre el menú del navegador, arriba a la derecha.</span><i class="palabra">⋮</i></li><li><span>Toca <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.</span><i>${ICONO_MAS}</i></li></ol>`;
  return html`<${Hoja} titulo="Instala Mochuelín" cerrar=${cerrar}><div class="centro"><${Mochuelin} animo="feliz" clase="guia"/></div>
    ${hecho ? html`<p class="centro"><b>¡Hecho!</b> Búscala en tu pantalla de inicio y ábrela desde ahí.</p>` : html`${porque}${pasos}`}
    <button class="boton texto" onClick=${cerrar}>${hecho ? 'Cerrar' : 'Seguir sin avisos'}</button><//>`;
}

// ══════════ NOTIFICACIONES ══════════
const encender = async () => { if (await cuenta.activaAvisos()) { aviso('Avisos activados'); return true; } aviso(Notification.permission === 'denied' ? 'Has bloqueado los avisos. Se cambian en los ajustes del móvil.' : 'Sin avisos por ahora.', true); return false; };
function PedirAvisos({ cerrar }) {
  return html`<${Hoja} titulo="Activa los avisos" cerrar=${cerrar}><div class="centro"><${Mochuelin} animo="sorpresa" clase="guia"/></div>
    <p><b>Es importante:</b> es la forma de enterarte de todo sin estar mirando la app.</p>
    <ul class="lista"><li>Un día antes de la jornada y otra vez unas horas antes.</li><li>Si se acerca la fecha y aún no has apuntado tu plato.</li><li>Cuando alguien se une o causa baja, añade un plato o trae algo a la despensa.</li><li>Si cambia el día o la hora.</li><li>Cuando alguien avisa de una alergia y tienes que revisar tu plato.</li><li>Cuando un invitado te pide algo, o te responden a ti.</li></ul>
    <${Boton} clase="gordo" hacer=${async () => { await encender(); cerrar(); }}>Activar avisos<//><button class="boton texto" onClick=${cerrar}>Ahora no</button><//>`;
}

/** Insiste mucho, pero nunca durante la cena ni mientras se escribe: la hoja sale al entrar, al cambiar de pantalla,
 *  al volver a la app y cada dos minutos. La tira de arriba se queda fija mientras falte algo. */
const ultima = { app: 0, avisos: 0 };
export function Empujones({ callado }) {
  const [hoja, setHoja] = useState(null); const [, pinta] = useState(0); const yo = cuenta.miCuenta();
  useEffect(() => cuenta.alBoton(() => pinta((x) => x + 1)), []);
  const faltaApp = !cuenta.instalada() && (cuenta.movil || cuenta.hayBoton()); const avisos = cuenta.estadoAvisos(); const faltaAviso = avisos === 'falta';
  const toca = !yo || callado ? null : faltaApp && cuenta.movil && !cuenta.puesta() ? 'app' : faltaAviso ? 'avisos' : null;
  useEffect(() => {
    if (!toca || hoja) return;
    let llega = true; const vuelve = () => { if (!document.hidden) llega = true; }; document.addEventListener('visibilitychange', vuelve);
    const t = setInterval(() => {
      if (document.hidden || document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea, select')) return;
      if (Date.now() - ultima[toca] > (llega ? 20e3 : 120e3)) setHoja(toca); else llega = false;
    }, 900);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vuelve); };
  }, [toca, hoja]);
  const cerrar = () => { ultima[hoja] = Date.now(); setHoja(null); pinta((x) => x + 1); };
  const tira = callado ? null : yo && faltaAviso ? ['avisos', 'Activa los avisos para no perderte nada', 'Activar'] : faltaApp ? ['app', cuenta.iOS ? 'Instala Mochuelín para recibir avisos' : 'Instala Mochuelín en tu móvil', 'Instalar'] : null;
  return html`${tira && html`<button class="tira" onClick=${() => setHoja(tira[0])}><span>${tira[1]}</span><b>${tira[2]}</b></button>`}
    ${yo && avisos === 'no' && !callado && html`<p class="tira"><span>Tienes los avisos bloqueados. Enciéndelos en los ajustes del móvil, en Mochuelín.</span></p>`}
    ${hoja === 'app' && html`<${Instalar} cerrar=${cerrar}/>`}${hoja === 'avisos' && html`<${PedirAvisos} cerrar=${cerrar}/>`}`;
}

// ══════════ AVATAR ══════════
function ElegirAvatar({ yo, cerrar }) {
  const ini = avatar(yo.avatar); const [k, setK] = useState(ini.clave); const [pl, setPl] = useState(ini.pluma); const [cat, setCat] = useState(CATEGORIAS.find((c) => c[2].some((x) => x[0] === ini.clave))[0]);
  const [, , lista] = CATEGORIAS.find((c) => c[0] === cat); const azar = () => { const a = avatar(alAzar()); setK(a.clave); setPl(a.pluma); setCat(CATEGORIAS.find((c) => c[2].some((x) => x[0] === a.clave))[0]); };
  return html`<${Hoja} titulo="Elige tu mochuelín" clase="armario" cerrar=${cerrar}>
    <div class="probador"><${Mochuelin} de=${`${k}-${pl}`} animo="feliz"/><div><b aria-live="polite">${avatar(k).nombre}</b><button type="button" class="boton chico claro" onClick=${azar}>Al azar</button></div></div>
    <div class="plumas" role="group" aria-label="Color de las plumas">${PLUMAS.map(([a], i) => html`<button type="button" aria-label=${'Plumas ' + COLORES[i]} aria-pressed=${i === pl} class=${i === pl ? 'on' : ''} style=${`background:${a}`} onClick=${() => setPl(i)}></button>`)}</div>
    <div class="cats" role="group" aria-label="Categorías">${CATEGORIAS.map(([id, n]) => html`<button type="button" key=${id} aria-pressed=${id === cat} class=${id === cat ? 'on' : ''} onClick=${() => setCat(id)}>${n}</button>`)}</div>
    <div class="percha" key=${cat}>${lista.map(([id, n, , p]) => html`<button type="button" key=${id} aria-pressed=${id === k} class=${id === k ? 'on' : ''} onClick=${() => { setK(id); if (id !== k) setPl(p); }}><${Mochuelin} de=${id === k ? `${id}-${pl}` : id}/><span>${n}</span></button>`)}</div>
    <div class="pie"><${Boton} clase="gordo" hacer=${async () => { await cuenta.enCuenta('avatar', { avatar: `${k}-${pl}` }); await cuenta.refresca(); aviso('Te queda genial'); cerrar(); }}>Quedarme con este<//></div><//>`;
}
const COLORES = ['castañas', 'verde azulado', 'rosas', 'azules', 'doradas', 'moradas', 'verdes', 'rojas', 'grises', 'marrones', 'coral', 'ciruela'];

// ══════════ MI CUENTA ══════════
export function MiCuenta({ yo }) {
  const [n, setN] = useState(yo.nombre); const [hoja, setHoja] = useState(null); const e = cuenta.estadoAvisos();
  const probar = async () => { const r = await cuenta.funcion('prueba', { sesion: guarda.lee('ses') }); aviso(r.enviados ? 'Enviado. Debería llegarte ahora.' : 'No hay ningún móvil con avisos. Actívalos otra vez.', !r.enviados); };
  return html`<${Barra}/><main class="mi-perfil"><h1>Tu cuenta</h1><p class="flojo">${yo.email}</p>
    ${yo.avatar && html`<section class="yo-mochuelo"><${Mochuelin} de=${yo.avatar} animo="feliz"/><div><h2>Tu mochuelín</h2><p>Te acompaña en todas las jornadas.</p><button class="boton" onClick=${() => setHoja('avatar')}>Cambiarlo</button></div></section>`}
    <form class="sumar" onSubmit=${(ev) => { ev.preventDefault(); intenta(async () => { await cuenta.enCuenta('nombre', { nombre: n }); await cuenta.refresca(); aviso('Guardado'); }); }}><input aria-label="Tu nombre" required maxlength="30" value=${n} onInput=${(ev) => setN(ev.target.value)}/><button class="boton claro">Guardar</button></form>
    ${yo.alergias && html`<section><h2>Alergias</h2><p>${yo.alergias_texto ? yo.alergias_texto[0].toUpperCase() + yo.alergias_texto.slice(1) + '.' : 'No has avisado de ninguna.'}</p><button class="boton claro" onClick=${() => setHoja('alergias')}>${yo.alergias_texto ? 'Cambiarlas o quitarlas' : 'Añadir'}</button></section>`}
    <section><h2>Avisos</h2>${e === 'si' ? html`<p>Activados en este móvil.</p><${Boton} clase="claro" hacer=${probar}>Enviarme uno de prueba<//>`
      : e === 'falta' ? html`<p>Te aviso antes de cada jornada y si falta tu plato.</p><${Boton} hacer=${async () => { await encender(); setHoja(null); }}>Activar avisos<//>`
      : e === 'no' ? html`<p>Están bloqueados. Enciéndelos en los ajustes del móvil, en Mochuelín.</p>`
      : e === 'instalar' ? html`<p>En el iPhone hay que instalar la app primero.</p><button class="boton" onClick=${() => setHoja('app')}>Ver cómo</button>` : html`<p>Este navegador no admite avisos.</p>`}</section>
    <a class="ayuda" href="#/guia"><i aria-hidden="true">?</i>Cómo funciona</a>
    ${yo.admin && html`<button class="boton noche" onClick=${() => ir('admin')}>Administración</button>`}
    <${Boton} clase="texto" hacer=${async () => { await cuenta.sal(); ir(''); }}>Cerrar sesión<//>
    <${Boton} clase="texto" hacer=${async () => { if (await pregunta('¿Borrar tu cuenta? Se borran también las jornadas que has montado, para todos, y tus platos y votos en las demás. No se puede recuperar.', 'Borrar mi cuenta')) { await cuenta.borraCuenta(); aviso('Cuenta borrada'); ir(''); } }}>Borrar mi cuenta<//>
    ${hoja === 'app' && html`<${Instalar} cerrar=${() => setHoja(null)}/>`}${hoja === 'avatar' && html`<${ElegirAvatar} yo=${yo} cerrar=${() => setHoja(null)}/>`}${hoja === 'alergias' && html`<${MisAlergias} cerrar=${() => setHoja(null)} hecho=${() => aviso('Guardado')}/>`}</main>`;
}

// ══════════ ADMINISTRACIÓN ══════════
const dia = (f) => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
function Mensaje({ para, hecho }) {
  const [d, setD] = useState({ titulo: '', texto: '', destino: 'todos' }); const set = (x) => setD((a) => ({ ...a, ...x }));
  const manda = (destino) => cuenta.funcion('mensaje', { sesion: guarda.lee('ses'), titulo: d.titulo, texto: d.texto, destino, id: para?.id });
  const listo = d.titulo.trim() && d.texto.trim(); const cuento = (r) => (r.total ? `Enviado a ${plural(r.enviados, 'móvil', 'móviles')}${r.enviados < r.total ? ` de ${r.total}` : ''}` : 'Nadie de ese grupo tiene los avisos activados');
  return html`<div class="mensaje"><${Campo} titulo="Título"><input maxlength="60" value=${d.titulo} onInput=${(e) => set({ titulo: e.target.value })}/><//>
    <${Campo} titulo="Mensaje" nota=${`${d.texto.length} de 180`}><textarea rows="3" maxlength="180" value=${d.texto} onInput=${(e) => set({ texto: e.target.value })}></textarea><//>
    ${!para && html`<${Opciones} titulo="¿Para quién?" valor=${d.destino} cambia=${(v) => set({ destino: v })} lista=${[['todos', 'Todos los usuarios'], ['anfitriones', 'Solo anfitriones', 'Quien ha montado alguna jornada']]}/>`}
    <${Boton} clase="gordo" disabled=${!listo} hacer=${async () => { const a = para ? para.nombre : d.destino === 'todos' ? 'todos los usuarios' : 'todos los anfitriones'; if (!await pregunta(`¿Enviar este aviso a ${a}? No se puede retirar.`, 'Enviar')) return; const r = await manda(para ? 'uno' : d.destino); aviso(cuento(r), !r.enviados); set({ titulo: '', texto: '' }); hecho?.(); }}>Enviar aviso<//>
    <${Boton} clase="texto" disabled=${!listo} hacer=${async () => { const r = await manda('yo'); aviso(r.enviados ? 'Prueba enviada a tu móvil' : 'Activa antes los avisos en tu cuenta.', !r.enviados); }}>Probarlo en mi móvil<//></div>`;
}
export function Admin() {
  const [p, setP] = useState(null); const [q, setQ] = useState(''); const [u, setU] = useState(null); const [ab, setAb] = useState(null);
  const panel = () => intenta(async () => setP(await cuenta.admin('panel')));
  const busca = (desde = 0) => intenta(async () => { const r = await cuenta.admin('usuarios', { q, desde }); setU((a) => ({ total: r.total, lista: desde ? [...a.lista, ...r.lista] : r.lista })); });
  useEffect(() => { panel(); }, []); useEffect(() => { const t = setTimeout(busca, u ? 300 : 0); return () => clearTimeout(t); }, [q]);
  const hace = async (accion) => { await cuenta.admin(accion, { id: ab.id }); setAb(null); busca(); panel(); };
  const cifra = (n, t) => html`<li><b>${n}</b><span>${t}</span></li>`;
  return html`<${Barra} volver=${() => ir('cuenta')} texto="Tu cuenta"/><main class="mi-perfil"><h1>Administración</h1>
    ${p && html`<ul class="cifras-admin">${cifra(p.cuentas, 'usuarios')}${cifra(p.nuevas, 'nuevos esta semana')}${cifra(p.con_avisos, 'con avisos')}${cifra(p.jornadas, 'jornadas')}${cifra(p.proximas, 'por celebrar')}${cifra(p.correos_hoy, 'correos hoy')}</ul>`}
    <button class="boton gordo noche" onClick=${() => ir('estadisticas')}>Ver las estadísticas</button>
    <section><h2>Enviar un aviso</h2><${Mensaje} hecho=${panel}/></section>
    <section><h2>Usuarios${u ? ` (${u.total})` : ''}</h2><input type="search" aria-label="Buscar usuario" placeholder="Nombre o correo" value=${q} onInput=${(e) => setQ(e.target.value)}/>
      <ul class="usuarios">${u?.lista.map((x) => html`<li key=${x.id}><button onClick=${() => setAb(x)}><span><b>${x.nombre}</b><small>${x.email}</small></span><small>${x.bloqueada ? 'bloqueado' : x.admin ? 'admin' : x.moviles ? 'con avisos' : 'sin avisos'}</small></button></li>`)}</ul>
      ${u && !u.total && html`<p class="flojo">Nadie con ese nombre.</p>`}${u && u.lista.length < u.total && html`<${Boton} clase="claro" hacer=${() => busca(u.lista.length)}>Ver más<//>`}</section>
    ${p?.mensajes.length > 0 && html`<section><h2>Avisos enviados</h2><ul class="usuarios">${p.mensajes.map((m) => html`<li key=${m.id} class="enviado"><b>${m.titulo}</b><span>${m.texto}</span><small>${dia(m.creado)} · ${m.destino} · ${plural(m.moviles, 'móvil', 'móviles')}</small></li>`)}</ul></section>`}
    ${ab && html`<${Hoja} titulo=${ab.nombre} cerrar=${() => setAb(null)}><p>${ab.email}<br/>Alta el ${dia(ab.creada)}. Última visita el ${dia(ab.vista)}.<br/>${plural(ab.anfitrion, 'jornada', 'jornadas')} como anfitrión y ${ab.invitado} como invitado.</p>
      ${ab.moviles > 0 ? html`<${Mensaje} para=${ab} hecho=${() => { setAb(null); panel(); }}/>` : html`<p class="flojo">No tiene los avisos activados.</p>`}
      ${!ab.admin && html`<div class="fila"><${Boton} clase="chico claro" hacer=${async () => { if (ab.bloqueada || await pregunta(`¿Bloquear a ${ab.nombre}? No podrá entrar hasta que lo desbloquees.`, 'Bloquear')) await hace(ab.bloqueada ? 'desbloquear' : 'bloquear'); }}>${ab.bloqueada ? 'Desbloquear' : 'Bloquear'}<//>
        <${Boton} clase="chico claro" hacer=${async () => { if (await pregunta(`¿Borrar la cuenta de ${ab.nombre}? También se borran las jornadas que ha montado. No se puede recuperar.`, 'Borrar')) await hace('borrar'); }}>Borrar cuenta<//></div>`}<//>`}</main>`;
}
