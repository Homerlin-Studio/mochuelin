// Comprueba en el servidor las reglas que no pueden depender del navegador.
import assert from 'node:assert/strict';
const U = (process.env.URL_API || 'http://localhost:8090') + '/rest/v1/rpc/'; const K = process.env.CLAVE || 'x';
const f = async (fn, a) => { const r = await fetch(U + fn, { method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json' }, body: JSON.stringify(a) }); const d = await r.json(); if (!r.ok) throw Object.assign(new Error(d.message), { code: d.code }); return d; };
const no = (p, re) => assert.rejects(p, (e) => { assert.match(e.message, re); return true; });
const ok = (t) => console.log('✓', t);
// Cada persona es una cuenta. Se abren como lo hace la función jg-cuenta cuando ya ha comprobado el correo.
const srv = async (fn, a) => { const r = await fetch(U + fn, { method: 'POST', headers: { apikey: 'servicio', 'Content-Type': 'application/json' }, body: JSON.stringify(a) }); return r.json(); };
const marca = Date.now(); let nc = 0;
const cuenta = async (nombre = 'Alguien') => (await srv('jg_srv_google', { correo: `c${++nc}.${marca}@prueba.es`, nombre })).sesion;
const entra = async (a) => { const token = await cuenta(); return { ...await f('jg_entrar', { ...a, sesion: token }), token }; };
const jornada = async (x = {}) => { const token = await cuenta('Ana'); const h = await f('jg_crear', { sesion: token, datos: { fecha: '2030-01-01T20:00:00Z', nombre: 'Prueba', anfitrion: 'Ana', comensales: ['Bea', 'Ciro', 'bea', ' '], autoria: 'final', votaciones: true, votos_anonimos: true, un_plato: true, orden_modo: 'sistema', ...x } });
  const c = h.codigo; const ac = (t) => (accion, datos = {}) => f('jg_accion', { codigo: c, token: t, accion, datos }); h.token = token; return { c, h, A: ac(token), ac }; };
const P = (t, x = {}) => ({ tipo: 'principal', titulo: t, categoria: 'mar', cancion: { id: 'x', titulo: 'y' }, ...x });

const { c, h, A, ac } = await jornada();
assert.equal(h.jornada.comensales.length, 3); ok('nombres repetidos y vacíos se ignoran');
const inv = await f('jg_ver', { codigo: c.toUpperCase() }); assert.ok(inv.invitacion && !inv.platos && !JSON.stringify(inv).includes('token')); ok('sin llave solo se ve la lista de nombres');
const id = (n) => inv.comensales.find((x) => x.nombre === n).id;
const carrera = await Promise.allSettled([1, 2, 3, 4].map(() => entra({ codigo: c, comensal: id('Bea') }))); assert.equal(carrera.filter((x) => x.status === 'fulfilled').length, 1); ok('cuatro móviles a la vez: solo uno se queda el nombre');
const B = ac(carrera.find((x) => x.status === 'fulfilled').value.token); const tb = carrera.find((x) => x.status === 'fulfilled').value.token;
const C = ac((await entra({ codigo: c, comensal: id('Ciro') })).token);
await no(entra({ codigo: c, comensal: id('Ana') }), /ya lo ha cogido/); await no(entra({ codigo: c, nombre: 'ANA' }), /Ya hay alguien/);
const D = ac((await entra({ codigo: c, nombre: 'Dora' })).token); ok('quien no está en la lista se crea');
for (const a of ['cerrar', 'empezar', 'servir', 'ajustes', 'terminar', 'borrar', 'comensal_quitar', 'comensal_liberar', 'peticion_responder', 'abrir_votos', 'cerrar_votos', 'reabrir', 'ordenar', 'carta', 'playlist', 'comensal_nuevo']) await no(B(a, {}), /anfitrión/); ok('un invitado no puede hacer nada del anfitrión');
await no(ac('mala')('votar'), /vinculado/);
let v = await B('plato_guardar', P('Mejillón', { peticion: 'horno', foto: 'data:image/jpeg;base64,AAAA' })); const pb = v.platos[0]; await no(B('plato_guardar', P('Otro')), /un solo plato/); ok('límite de un plato por persona');
await no(C('plato_guardar', P('Hack', { id: pb.id })), /no es tuyo/); await C('plato_borrar', { id: pb.id });
v = await C('plato_guardar', P('Flan', { tipo: 'postre' })); const pm = v.platos.find((p) => p.titulo === 'Mejillón'); assert.ok(pm && pm.autor === null && pm.peticion === null && !('comensal' in pm)); ok('autor y petición ocultos para los demás, y nadie toca platos ajenos');
v = await A('plato_guardar', P('Arroz')); assert.equal(v.platos.find((p) => p.titulo === 'Mejillón').peticion, 'horno'); assert.equal(v.platos.find((p) => p.titulo === 'Mejillón').autor, null);
await no(A('peticion_responder', { id: pb.id, ok: false }), /problema/); await A('peticion_responder', { id: pb.id, ok: false, respuesta: 'El horno está roto' });
v = await f('jg_ver', { codigo: c, token: tb }); assert.equal(v.platos.find((p) => p.mio).peticion_respuesta, 'El horno está roto'); ok('petición, respuesta y motivo'); assert.equal(await f('jg_ver', { codigo: c, token: tb, rev: v.rev }), null);
v = await B('plato_guardar', P('Mejillón', { id: pb.id, peticion: 'sartén' })); assert.equal(v.platos.find((p) => p.mio).peticion_estado, 'pendiente'); assert.ok(v.platos.find((p) => p.mio).foto); ok('cambiar la petición la vuelve a dejar pendiente; la foto se conserva');
assert.equal(await f('jg_foto', { codigo: c, token: tb, foto: pb.foto }), 'data:image/jpeg;base64,AAAA'); assert.equal(await f('jg_foto', { codigo: c, token: 'x', foto: pb.foto }), null);
await assert.rejects(B('plato_guardar', P('M', { id: pb.id, foto: 'data:image/svg+xml;base64,AAAA' }))); ok('fotos solo con llave y solo de imagen');
await D('aporte_nuevo', { texto: '6 cervezas' });
await no(A('cerrar', { orden: [pb.id] }), /cambiar los platos/); const o = v.platos.map((p) => p.id); await A('cerrar', { orden: o }); await no(B('plato_borrar', { id: pb.id }), /cerrado/); ok('menú cerrado, platos fijos');
await A('empezar'); await A('servir', { id: pb.id }); await no(C('votar', { id: pb.id, estrellas: 5 }), /cerrada/); await A('abrir_votos'); await no(B('votar', { id: pb.id, estrellas: 5 }), /uno mismo/); await assert.rejects(C('votar', { id: pb.id, estrellas: 6 }));
await Promise.all([C('votar', { id: pb.id, estrellas: 2 }), D('votar', { id: pb.id, estrellas: 4 }), A('votar', { id: pb.id, estrellas: 5 })]); v = await C('votar', { id: pb.id, estrellas: 5 }); let q = v.platos.find((p) => p.id === pb.id); assert.equal(q.n_votos, 3); assert.equal(q.mi_voto, 5); assert.equal(q.media, null); ok('votos a la vez, cambio de voto, sin autovoto y media oculta hasta el final');
v = await A('terminar'); q = v.platos.find((p) => p.id === pb.id); assert.equal(q.media, 4.67); assert.equal(q.cincos, 2); assert.equal(q.votos, null); assert.equal(q.autor, id('Bea')); ok('al terminar: media, autor descubierto y votos secretos ocultos');
const s = await jornada({ votos_anonimos: false }); await s.A('plato_guardar', P('X')); const t = (await entra({ codigo: s.c, nombre: 'Zoe' })).token; const Z = s.ac(t); v = await Z('aporte_nuevo', { texto: 'hielo' }); await s.A('cerrar', { orden: [v.platos[0].id] }); await s.A('empezar'); await s.A('servir', { id: v.platos[0].id }); await s.A('abrir_votos'); await Z('votar', { id: v.platos[0].id, estrellas: 3 }); await s.A('terminar'); v = await f('jg_ver', { codigo: s.c, token: t }); assert.ok(v.platos[0].autor); assert.equal(v.platos[0].votos[0].e, 3); ok('al terminar, todos ven el autor y los votos públicos');
const z = v.comensales.find((x) => x.nombre === 'Zoe').id; await s.A('comensal_liberar', { id: z }); await no(Z('aporte_nuevo', { texto: 'a' }), /vinculado/); await entra({ codigo: s.c, comensal: z }); ok('liberar un nombre para cambiar de móvil');
v = await s.A('peticion_responder', { id: '00000000-0000-0000-0000-000000000000', ok: true });
const m = await jornada({ mapa: 'Calle Mayor 1', lugar: '3.º B' }); assert.equal(m.h.jornada.mapa, 'Calle Mayor 1'); assert.ok(!/Calle Mayor|3\.º B/.test(JSON.stringify(await f('jg_ver', { codigo: m.c })))); assert.equal((await m.A('ajustes', { mapa: '40.1,-3.2' })).mapa, '40.1,-3.2'); await m.A('borrar'); ok('la ubicación solo la ve quien ya está en la mesa');
await s.A('borrar'); await no(f('jg_ver', { codigo: s.c }), /No encontramos/); await A('borrar'); ok('borrar');

// ── cuentas ──
await no(f('jg_crear', { datos: { nombre: 'X' } }), /tu cuenta/); await no(f('jg_entrar', { codigo: 'x', sesion: 'mala' }), /tu cuenta/); assert.equal(await f('jg_yo', { sesion: 'mala' }), null); ok('sin cuenta no se crea ni se entra');
await no(jornada({ fecha: '' }), /día y la hora/);
const internas = { jg_srv_codigo: { correo: 'a', ip: 'b', tipo: 'alta' }, jg_srv_confirmar: { correo: 'a', codigo: 'a' }, jg_srv_clave: { correo: 'a', clave: 'a', ip: 'a' }, jg_srv_google: { correo: 'a', nombre: 'a' }, jg_srv_ajuste: { nombre: 'cron' }, jg_srv_recordatorios: {}, jg_srv_mensaje: { sesion: 'a', titulo: 'a', texto: 'a', destino: 'todos' }, jg_srv_mis_moviles: { sesion: 'a' }, jg_srv_baja: { endpoints: ['a'] } };
for (const fn in internas) await assert.rejects(f(fn, internas[fn]), (e) => e.code === '42501'); ok('las funciones internas están cerradas al navegador');
const j1 = await jornada({ nombre: 'Una' }); const inv1 = await entra({ codigo: j1.c, nombre: 'Leo' });
const otra = await f('jg_entrar', { codigo: j1.c, nombre: 'Leo dos', sesion: inv1.token }); assert.equal(otra.jornada.comensales.length, 4); ok('una cuenta ocupa un solo sitio en cada mesa');
const yo = await f('jg_yo', { sesion: inv1.token }); assert.deepEqual([yo.jornadas[0].nombre, yo.jornadas[0].anfitrion, yo.admin], ['Una', false, false]); ok('mis jornadas');
await no(f('jg_admin', { sesion: inv1.token, accion: 'usuarios' }), /administración/); ok('un usuario normal no administra');

assert.equal((await srv('jg_srv_codigo', { correo: 'jefa@prueba.es', ip: '9', tipo: 'alta', clave: 'x', nombre: 'Intrusa' })).error, 'existe'); await no(f('codigo_admin', {}), /^/); ok('nadie puede quedarse con la cuenta de administración');
const jefa = (await srv('jg_srv_google', { correo: 'jefa@prueba.es', nombre: 'Jefa' })).sesion; const ad = (accion, datos = {}) => f('jg_admin', { sesion: jefa, accion, datos });
assert.ok((await ad('panel')).cuentas > 3); const us = await ad('usuarios', { q: yo.email.toUpperCase() }); assert.equal(us.total, 1); assert.equal(us.lista[0].invitado, 1); assert.ok(!JSON.stringify(us).includes('hash'));
await no(ad('bloquear', { id: (await ad('usuarios', { q: 'jefa@' })).lista[0].id }), /no se puede tocar/);
await ad('bloquear', { id: us.lista[0].id }); assert.equal(await f('jg_yo', { sesion: inv1.token }), null); await no(f('jg_accion', { codigo: j1.c, token: inv1.token, accion: 'aporte_nuevo', datos: { texto: 'a' } }), /vinculado/);
assert.equal((await srv('jg_srv_google', { correo: yo.email, nombre: 'x' })).error, 'bloqueada');
await ad('desbloquear', { id: us.lista[0].id }); inv1.token = (await srv('jg_srv_google', { correo: yo.email, nombre: 'x' })).sesion; ok('la administración busca, bloquea y desbloquea');

const co = `cod.${marca}@prueba.es`; const alta = (correo, clave = 'resumen', nombre = 'Cora') => srv('jg_srv_codigo', { correo, ip: '1', tipo: 'alta', clave, nombre }); const conf = (correo, codigo, clave = null) => srv('jg_srv_confirmar', { correo, codigo, clave }); const pasa = (correo, clave) => srv('jg_srv_clave', { correo, clave, ip: '1' });
const k = await alta(co); assert.match(k.codigo, /^[0-9]{6}$/); assert.equal((await alta(co)).error, 'espera'); assert.equal((await pasa(co, 'resumen')).error, 'no_existe'); assert.ok((await conf(co, k.codigo)).sesion); assert.equal((await conf(co, k.codigo)).error, 'caducado'); assert.equal((await alta(co)).error, 'existe'); ok('la cuenta nace al confirmar el correo, y el código sirve una vez');
const s1 = await pasa(co, 'resumen'); assert.equal((await f('jg_yo', { sesion: s1.sesion })).nombre, 'Cora'); assert.equal((await pasa(co, 'otra')).error, 'mal'); ok('después se entra solo con la contraseña');
const co2 = `x${co}`; const k2 = await alta(co2); const malo = k2.codigo === '000000' ? '111111' : '000000'; for (let i = 0; i < 5; i++) assert.equal((await conf(co2, malo)).error, 'codigo'); assert.equal((await conf(co2, k2.codigo)).error, 'caducado'); ok('cinco fallos anulan el código');
for (let i = 0; i < 9; i++) await pasa(co, 'otra'); assert.equal((await pasa(co, 'resumen')).error, 'fallos'); ok('diez contraseñas mal frenan los intentos');
assert.equal((await srv('jg_srv_codigo', { correo: 'nadie@prueba.es', ip: '1', tipo: 'clave' })).error, 'no_existe'); assert.equal((await pasa(yo.email, 'x')).error, 'sin_clave');
const k3 = await srv('jg_srv_codigo', { correo: yo.email, ip: '1', tipo: 'clave' }); assert.equal((await conf(yo.email, k3.codigo)).error, 'clave'); inv1.vieja = inv1.token; inv1.token = (await conf(yo.email, k3.codigo, 'nueva')).sesion; assert.equal(await f('jg_yo', { sesion: inv1.vieja }), null); assert.ok((await pasa(yo.email, 'nueva')).sesion); ok('contraseña olvidada: pone una nueva y cierra las demás sesiones');

const dos = await f('jg_crear', { sesion: inv1.token, datos: { nombre: 'De Leo', anfitrion: 'Leo', fecha: '2030-01-01T20:00:00Z' } }); await f('jg_accion', { codigo: j1.c, token: inv1.token, accion: 'plato_guardar', datos: P('Gazpacho') });
await f('jg_cuenta', { sesion: inv1.token, accion: 'borrar' }); await no(f('jg_ver', { codigo: dos.codigo }), /No encontramos/);
v = await f('jg_ver', { codigo: j1.c, token: j1.h.token }); assert.ok(!v.platos.length && !v.comensales.some((x) => x.nombre === 'Leo')); assert.equal(await f('jg_yo', { sesion: inv1.token }), null); await j1.A('borrar'); ok('borrar la cuenta borra sus datos');
{
  const v = `ava.${marca}@prueba.es`; const s = (await srv('jg_srv_google', { correo: v, nombre: 'Ava' })).sesion; const uno = (await f('jg_yo', { sesion: s })).avatar; assert.match(uno, /^~[0-9a-f]{10}$/);
  const j = await f('jg_crear', { datos: { nombre: 'Avatares', anfitrion: 'Ava', comensales: ['Teo'], fecha: new Date(Date.now() + 9e8).toISOString() }, sesion: s }); const [a, t] = j.jornada.comensales; assert.equal(a.avatar, uno); assert.match(t.avatar, /^~/); assert.notEqual(t.avatar, uno);
  await no(f('jg_cuenta', { sesion: s, accion: 'avatar', datos: { avatar: '<b>-1' } }), /mochuelín/); await f('jg_cuenta', { sesion: s, accion: 'avatar', datos: { avatar: 'rockero-3' } });
  const b = await f('jg_ver', { codigo: j.codigo, token: s, rev: j.jornada.rev }); assert.equal(b.comensales[0].avatar, 'rockero-3'); assert.equal((await f('jg_ver', { codigo: j.codigo })).comensales[0].avatar, 'rockero-3'); assert.equal((await f('jg_yo', { sesion: s })).avatar, 'rockero-3');
  const dos = (await srv('jg_srv_google', { correo: 'b' + v, nombre: 'Teo' })).sesion; await f('jg_cuenta', { sesion: dos, accion: 'avatar', datos: { avatar: 'cisne-9' } }); const e = await f('jg_entrar', { codigo: j.codigo, comensal: t.id, nombre: null, sesion: dos }); assert.equal(e.jornada.comensales.find((x) => x.id === t.id).avatar, 'cisne-9'); ok('el avatar del perfil sustituye al del azar en todas las mesas');
}
// ── premios extra, foto y recuerdo ──
{ const g = await jornada({ un_plato: false }); const R = (t) => (accion, datos = {}) => f('jg_recuerdo', { codigo: g.c, token: t, accion, datos }); const b = (await entra({ codigo: g.c, nombre: 'Leo' })).token; const RA = R(g.h.token), RB = R(b);
  await g.A('plato_guardar', P('Uno')); await g.ac(b)('plato_guardar', P('Dos', { cancion: null })); let w = await g.ac(b)('plato_guardar', P('Tres')); const q = (n) => w.platos.find((p) => p.titulo === n).id; await no(RA('paso', { a: 'premios' }), /no ha terminado/);
  await g.A('cerrar', { orden: w.platos.map((p) => p.id) }); await g.A('empezar'); w = await g.A('terminar'); assert.equal(w.fin, 'podio'); await no(RB('paso', { a: 'premios' }), /anfitrión/); await no(RB('votar', { premio: 'loco', plato: q('Uno') }), /cerrada/); await no(RA('foto', { foto: 'data:image/png;base64,AAAA' }), /no toca/);
  await RA('paso', { a: 'premios' }); await no(RA('votar', { premio: 'loco', plato: q('Uno') }), /uno mismo/); await no(RA('votar', { premio: 'maridaje', plato: q('Dos') }), /canción/); await assert.rejects(RA('votar', { premio: 'otro', plato: q('Dos') }));
  await RA('votar', { premio: 'loco', plato: q('Dos') }); await RA('votar', { premio: 'loco', plato: q('Tres') }); w = await RB('votar', { premio: 'loco', plato: q('Uno') }); const l = w.premios.find((p) => p.id === 'loco'); assert.equal(l.n_votos, 2); assert.equal(l.mio, q('Uno')); assert.equal(l.ganan, null); ok('premios: un voto por persona y premio, sin autovoto y ganador oculto');
  w = await RA('paso', { a: 'foto' }); assert.deepEqual(w.premios.find((p) => p.id === 'loco').ganan.sort(), [q('Uno'), q('Tres')].sort()); assert.deepEqual(w.premios.find((p) => p.id === 'maridaje').ganan, []); assert.equal((await RA('paso', { a: 'premios' })).fin, 'foto'); await no(RB('votar', { premio: 'loco', plato: q('Uno') }), /cerrada/); ok('premios descubiertos a la vez para todos, con empate, y sin vuelta atrás');
  await no(RB('foto', { foto: null }), /anfitrión/); await assert.rejects(RA('foto', { foto: 'data:text/html;base64,AAAA' })); w = await RA('foto', { foto: 'data:image/png;base64,AAAA' }); assert.equal(await f('jg_foto', { codigo: g.c, token: b, foto: w.foto_recuerdo }), 'data:image/png;base64,AAAA'); assert.equal(await f('jg_foto', { codigo: g.c, token: await cuenta(), foto: w.foto_recuerdo }), null); w = await RA('paso', { a: 'recuerdo' }); assert.equal(w.fin, 'recuerdo'); assert.ok((await RA('foto', { foto: 'data:image/png;base64,BBBB' })).foto_recuerdo !== w.foto_recuerdo); ok('la foto recuerdo la pone el anfitrión y solo la ve la mesa'); }
