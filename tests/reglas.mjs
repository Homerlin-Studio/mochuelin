// Comprueba en el servidor las reglas que no pueden depender del navegador.
import assert from 'node:assert/strict';
const U = (process.env.URL_API || 'http://localhost:8090') + '/rest/v1/rpc/'; const K = process.env.CLAVE || 'x';
const f = async (fn, a) => { const r = await fetch(U + fn, { method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json' }, body: JSON.stringify(a) }); const d = await r.json(); if (!r.ok) throw Object.assign(new Error(d.message), { code: d.code }); return d; };
const no = (p, re) => assert.rejects(p, (e) => { assert.match(e.message, re); return true; });
const ok = (t) => console.log('✓', t);
// Cada persona es una cuenta. Se abren como lo hace la función jg-cuenta cuando ya ha comprobado el correo.
const srv = async (fn, a) => { const r = await fetch(U + fn, { method: 'POST', headers: { apikey: 'servicio', 'Content-Type': 'application/json' }, body: JSON.stringify(a) }); return r.json(); };
const marca = Date.now(); let nc = 0;
const cuenta = async (nombre = 'Alguien') => (await srv('jg_srv_entrar', { correo: `c${++nc}.${marca}@prueba.es`, codigo: null, google: true, nombre })).sesion;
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
const s = await jornada({ autoria: 'secreto', votos_anonimos: false }); await s.A('plato_guardar', P('X')); const t = (await entra({ codigo: s.c, nombre: 'Zoe' })).token; const Z = s.ac(t); v = await Z('aporte_nuevo', { texto: 'hielo' }); await s.A('cerrar', { orden: [v.platos[0].id] }); await s.A('empezar'); await s.A('servir', { id: v.platos[0].id }); await s.A('abrir_votos'); await Z('votar', { id: v.platos[0].id, estrellas: 3 }); await s.A('terminar'); v = await f('jg_ver', { codigo: s.c, token: t }); assert.equal(v.platos[0].autor, null); assert.equal(v.platos[0].votos[0].e, 3); ok('modo «nunca»: el autor no se revela; votos públicos sí');
const z = v.comensales.find((x) => x.nombre === 'Zoe').id; await s.A('comensal_liberar', { id: z }); await no(Z('aporte_nuevo', { texto: 'a' }), /vinculado/); await entra({ codigo: s.c, comensal: z }); ok('liberar un nombre para cambiar de móvil');
v = await s.A('peticion_responder', { id: '00000000-0000-0000-0000-000000000000', ok: true });
const m = await jornada({ mapa: 'Calle Mayor 1', lugar: '3.º B' }); assert.equal(m.h.jornada.mapa, 'Calle Mayor 1'); assert.ok(!/Calle Mayor|3\.º B/.test(JSON.stringify(await f('jg_ver', { codigo: m.c })))); assert.equal((await m.A('ajustes', { mapa: '40.1,-3.2' })).mapa, '40.1,-3.2'); await m.A('borrar'); ok('la ubicación solo la ve quien ya está en la mesa');
await s.A('borrar'); await no(f('jg_ver', { codigo: s.c }), /No encontramos/); await A('borrar'); ok('borrar');

// ── cuentas ──
await no(f('jg_crear', { datos: { nombre: 'X' } }), /tu cuenta/); await no(f('jg_entrar', { codigo: 'x', sesion: 'mala' }), /tu cuenta/); assert.equal(await f('jg_yo', { sesion: 'mala' }), null); ok('sin cuenta no se crea ni se entra');
await no(jornada({ fecha: '' }), /día y la hora/);
const internas = { jg_srv_codigo: { correo: 'a', ip: 'b' }, jg_srv_entrar: { correo: 'a', codigo: 'a', google: true, nombre: 'a' }, jg_srv_ajuste: { nombre: 'cron' }, jg_srv_recordatorios: {}, jg_srv_mensaje: { sesion: 'a', titulo: 'a', texto: 'a', destino: 'todos' }, jg_srv_mis_moviles: { sesion: 'a' }, jg_srv_baja: { endpoints: ['a'] } };
for (const fn in internas) await assert.rejects(f(fn, internas[fn]), (e) => e.code === '42501'); ok('las funciones internas están cerradas al navegador');
const j1 = await jornada({ nombre: 'Una' }); const inv1 = await entra({ codigo: j1.c, nombre: 'Leo' });
const otra = await f('jg_entrar', { codigo: j1.c, nombre: 'Leo dos', sesion: inv1.token }); assert.equal(otra.jornada.comensales.length, 4); ok('una cuenta ocupa un solo sitio en cada mesa');
const yo = await f('jg_yo', { sesion: inv1.token }); assert.deepEqual([yo.jornadas[0].nombre, yo.jornadas[0].anfitrion, yo.admin], ['Una', false, false]); ok('mis jornadas');
await no(f('jg_admin', { sesion: inv1.token, accion: 'usuarios' }), /administración/); ok('un usuario normal no administra');

const jefa = (await srv('jg_srv_entrar', { correo: 'jefa@prueba.es', codigo: null, google: true, nombre: 'Jefa' })).sesion; const ad = (accion, datos = {}) => f('jg_admin', { sesion: jefa, accion, datos });
assert.ok((await ad('panel')).cuentas > 3); const us = await ad('usuarios', { q: yo.email.toUpperCase() }); assert.equal(us.total, 1); assert.equal(us.lista[0].invitado, 1); assert.ok(!JSON.stringify(us).includes('hash'));
await no(ad('bloquear', { id: (await ad('usuarios', { q: 'jefa@' })).lista[0].id }), /no se puede tocar/);
await ad('bloquear', { id: us.lista[0].id }); assert.equal(await f('jg_yo', { sesion: inv1.token }), null); await no(f('jg_accion', { codigo: j1.c, token: inv1.token, accion: 'aporte_nuevo', datos: { texto: 'a' } }), /vinculado/);
assert.equal((await srv('jg_srv_entrar', { correo: yo.email, codigo: null, google: true, nombre: 'x' })).error, 'bloqueada');
await ad('desbloquear', { id: us.lista[0].id }); inv1.token = (await srv('jg_srv_entrar', { correo: yo.email, codigo: null, google: true, nombre: 'x' })).sesion; ok('la administración busca, bloquea y desbloquea');

const co = `cod.${marca}@prueba.es`; const k = await srv('jg_srv_codigo', { correo: co, ip: '1' }); assert.match(k.codigo, /^[0-9]{6}$/); assert.ok(k.nueva); assert.equal((await srv('jg_srv_codigo', { correo: co, ip: '1' })).error, 'espera');
const en = (correo, codigo, nombre = null) => srv('jg_srv_entrar', { correo, codigo, google: false, nombre });
assert.equal((await en(co, k.codigo)).error, 'nombre'); assert.ok((await en(co, k.codigo, 'Cora')).sesion); assert.equal((await en(co, k.codigo, 'Cora')).error, 'caducado'); ok('el código sirve una sola vez');
const co2 = `x${co}`; const k2 = await srv('jg_srv_codigo', { correo: co2, ip: '1' }); const malo = k2.codigo === '000000' ? '111111' : '000000';
for (let i = 0; i < 5; i++) assert.equal((await en(co2, malo, 'x')).error, 'codigo');
assert.equal((await en(co2, k2.codigo, 'x')).error, 'caducado'); ok('cinco fallos anulan el código');

const dos = await f('jg_crear', { sesion: inv1.token, datos: { nombre: 'De Leo', anfitrion: 'Leo', fecha: '2030-01-01T20:00:00Z' } }); await f('jg_accion', { codigo: j1.c, token: inv1.token, accion: 'plato_guardar', datos: P('Gazpacho') });
await f('jg_cuenta', { sesion: inv1.token, accion: 'borrar' }); await no(f('jg_ver', { codigo: dos.codigo }), /No encontramos/);
v = await f('jg_ver', { codigo: j1.c, token: j1.h.token }); assert.ok(!v.platos.length && !v.comensales.some((x) => x.nombre === 'Leo')); assert.equal(await f('jg_yo', { sesion: inv1.token }), null); await j1.A('borrar'); ok('borrar la cuenta borra sus datos');
