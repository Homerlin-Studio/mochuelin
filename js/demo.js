// Jornada de prueba: el mismo comportamiento que el servidor, pero en este móvil
// y con amigos de mentira que se apuntan, cocinan y votan solos.
import { guarda } from './api.js';
import { conocida, claseDe, misma } from './clases.js';
import { ordenar } from './orden.js';

const falla = (m) => { throw Object.assign(new Error(m), { nuestro: true }); };
const id = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
const limpio = (t) => (t || '').trim() || null;
const lee = (c) => guarda.lee('demo:' + c, null);
const pon = (j) => { j.rev++; guarda.pon('demo:' + j.codigo, j); };

const RECETAS = [
  { tipo: 'principal', categoria: 'mar', titulo: 'Mejillón sobre puré de coliflor', como_comer: 'De un solo bocado, para fundir la suavidad del puré con la intensidad del mejillón.', cancion: { id: null, titulo: 'Mediterráneo', artista: 'Joan Manuel Serrat' }, peticion: 'Un golpe de horno, 5 minutos a 200 grados' },
  { tipo: 'principal', categoria: 'frio', titulo: 'Salmorejo con helado de aceite', como_comer: 'Empieza por el borde y llega al helado sin prisa.', cancion: { id: null, titulo: 'Entre dos aguas', artista: 'Paco de Lucía' } },
  { tipo: 'postre', categoria: 'choco', titulo: 'Coulant que tiembla', como_comer: 'Rompe el centro y cuenta hasta tres.', cancion: { id: null, titulo: 'Je veux', artista: 'Zaz' }, peticion: 'Microondas, 30 segundos justo antes de servir' },
  { tipo: 'principal', categoria: 'bocado', titulo: 'Croquetas de la abuela Pili', como_comer: 'Con los dedos. Está permitido repetir.', cancion: { id: null, titulo: 'Un ramito de violetas', artista: 'Cecilia' } },
  { tipo: 'principal', categoria: 'carne', titulo: 'Carrillera al vino tinto', como_comer: 'Sin cuchillo: si hace falta, la he hecho mal.', cancion: { id: null, titulo: 'Feeling Good', artista: 'Nina Simone' }, peticion: 'Siete platos hondos' },
  { tipo: 'postre', categoria: 'fruta', titulo: 'Piña asada con lima', como_comer: null, cancion: { id: null, titulo: 'Macarena', artista: 'Los del Río' } },
  { tipo: 'principal', categoria: 'arroz', titulo: 'Arroz meloso de setas', como_comer: 'De fuera hacia dentro, que quema.', cancion: { id: null, titulo: 'La flaca', artista: 'Jarabe de Palo' } },
];
const APORTES = ['Una botella de vino tinto', '6 cervezas', 'Patatas fritas y aceitunas', 'Pan de pueblo', 'Hielo, mucho hielo'];

function vista(j) {
  const yo = j.comensales.find((c) => c.id === j.yo);
  const fin = j.estado === 'terminada';
  return { con_clases: true, ...structuredClone({ ...j, votos: undefined, fotos: undefined, bots: undefined }),
    comensales: j.comensales.map((c) => ({ ...c, platos: j.platos.filter((p) => p.comensal === c.id).length })),
    platos: [...j.platos].sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99) || (a.id < b.id ? -1 : 1)).map((p) => {
      const v = Object.entries(j.votos[p.id] || {}); const mio = p.comensal === j.yo;
      const ve = mio || p.servido || fin || j.autoria === 'nombre';
      return { ...p, comensal: undefined, mio, foto: ve ? p.foto : null, foto_tapada: !!p.foto && !ve, como_comer: ve ? p.como_comer : null, destapado: !!p.servido || fin, clase: mio || p.servido || fin ? p.clase : null, categoria: mio || p.servido || fin ? p.categoria : 'otro' + (p.categoria?.match(/:.*/)?.[0] || ''),
        autor: mio || j.autoria === 'nombre' || fin ? p.comensal : null,
        peticion: yo.anfitrion || mio ? p.peticion : null,
        mi_voto: j.votos[p.id]?.[j.yo] ?? null, n_votos: v.length,
        media: fin && v.length ? Math.round(v.reduce((s, x) => s + x[1], 0) / v.length * 100) / 100 : null,
        cincos: fin ? v.filter((x) => x[1] === 5).length : null,
        votos: fin && !j.votos_anonimos ? v.map(([c, e]) => ({ c, e })).sort((a, b) => b.e - a.e) : null };
    }) };
}

// Un paso de los amigos de mentira cada vez que la app pregunta si hay novedades.
function bots(j) {
  const ahora = Date.now();
  if (ahora < (j.bots.sig || 0)) return;
  const otros = j.comensales.filter((c) => c.id !== j.yo);
  if (j.estado === 'abierta') {
    const c = otros.find((x) => !j.bots.hecho.includes(x.id));
    if (!c) return;
    j.bots.sig = ahora + 1800;
    if (!c.vinculado) { c.vinculado = true; pon(j); return; }
    const libres = RECETAS.filter((x) => !j.platos.some((p) => misma(p.clase, conocida(x.titulo)))); const r = (libres.length ? libres : RECETAS)[j.bots.hecho.length % (libres.length || RECETAS.length)];
    j.platos.push({ id: id(), comensal: c.id, foto: null, orden: null, servido: null, peticion: null, peticion_respuesta: null, ...r, clase: conocida(r.titulo), peticion_estado: r.peticion ? 'pendiente' : null });
    if (j.bots.hecho.length < APORTES.length) j.aportes.push({ id: id(), comensal: c.id, texto: APORTES[j.bots.hecho.length] });
    j.bots.hecho.push(c.id); pon(j);
  } else if (j.estado === 'directo' && j.votando) {
    const p = j.platos.find((x) => x.id === j.plato_actual);
    const v = (j.votos[p.id] ||= {});
    const c = otros.find((x) => x.id !== p.comensal && !v[x.id]);
    if (!c) return;
    j.bots.sig = ahora + 700;
    v[c.id] = 2 + Math.floor(Math.random() * 4); pon(j);
  }
}

// Igual que jornadas.repetida
function repite(j, clase, titulo, p) {
  const hay = (t) => j.platos.some((x) => x !== p && misma(x.clase, t)); const cl = claseDe(clase); const s = conocida(titulo);
  return cl && !misma(cl, p?.clase) && hay(cl) ? cl : s && s !== conocida(p?.titulo) && !misma(s, cl) && hay(s) ? s : null;
}

export const demo = {
  async repetida(codigo, token, clase, titulo, plato) { const j = lee(codigo); return { repetida: repite(j, clase, titulo, j.platos.find((p) => p.id === plato && p.comensal === j.yo)) }; },
  async crear(d) {
    if (!limpio(d.nombre)) falla('Ponle nombre a la jornada.');
    if (!limpio(d.anfitrion)) falla('Falta tu nombre.');
    const yo = id(); const vistos = new Set([d.anfitrion.trim().toLowerCase()]);
    const j = { codigo: 'prueba' + id().slice(0, 5), nombre: d.nombre.trim(), fecha: d.fecha || null, lugar: limpio(d.lugar), mapa: limpio(d.mapa),
      autoria: d.autoria, votaciones: d.votaciones, votos_anonimos: d.votos_anonimos, un_plato: d.un_plato, orden_modo: d.orden_modo,
      estado: 'abierta', plantilla: 'mantel', formato: 'a4', playlist: null, plato_actual: null, votando: false, rev: 0, yo,
      comensales: [{ id: yo, nombre: d.anfitrion.trim(), anfitrion: true, color: 0, vinculado: true }],
      platos: [], aportes: [], votos: {}, fotos: {}, bots: { hecho: [], sig: Date.now() + 2500 } };
    for (const n of d.comensales || []) {
      if (!limpio(n) || vistos.has(n.trim().toLowerCase())) continue;
      vistos.add(n.trim().toLowerCase());
      j.comensales.push({ id: id(), nombre: n.trim(), anfitrion: false, color: j.comensales.length % 8, vinculado: false });
    }
    pon(j);
    return { codigo: j.codigo, token: 'demo', jornada: vista(j) };
  },
  async ver(codigo, token, rev) {
    const j = lee(codigo);
    if (!j) falla('No encontramos esa jornada en este móvil.');
    bots(j);
    return rev === j.rev ? null : vista(j);
  },
  async entrar() { falla('La jornada de prueba es solo para ti.'); },
  async foto(codigo, _t, f) { return lee(codigo)?.fotos[f] || null; },
  async accion(codigo, _t, a, d = {}) {
    const j = lee(codigo);
    if (!j) falla('No encontramos esa jornada en este móvil.');
    const p = j.platos.find((x) => x.id === d.id);
    const abierta = () => j.estado === 'abierta' || falla('El menú ya está cerrado.');
    const acciones = {
      plato_guardar() {
        abierta();
        if (!limpio(d.titulo)) falla('Tu plato necesita un nombre.');
        const pet = limpio(d.peticion);
        let q = p; const cl = claseDe(d.clase);
        if (!p && !cl) falla('Di qué plato es.');
        const re = repite(j, d.clase, d.titulo, p); if (re) falla(`Ya hay «${re}» en esta jornada. Elige otro plato.`);
        if (!q) {
          if (j.un_plato && j.platos.some((x) => x.comensal === j.yo)) falla('En esta jornada cada comensal trae un solo plato.');
          q = { id: id(), comensal: j.yo, foto: null, orden: null, servido: null }; j.platos.push(q);
        }
        if (pet !== (q.peticion ?? null)) { q.peticion_estado = pet ? 'pendiente' : null; q.peticion_respuesta = null; }
        Object.assign(q, { tipo: d.tipo, titulo: d.titulo.trim(), clase: cl || q.clase || null, como_comer: limpio(d.como_comer), categoria: d.categoria, cancion: d.cancion, peticion: pet });
        if ('foto' in d) { delete j.fotos[q.foto]; q.foto = d.foto ? id() : null; if (d.foto) j.fotos[q.foto] = d.foto; }
      },
      plato_borrar() { abierta(); j.platos = j.platos.filter((x) => x.id !== d.id || x.comensal !== j.yo); },
      aporte_nuevo() { limpio(d.texto) || falla('Escribe qué traes.'); j.aportes.push({ id: id(), comensal: j.yo, texto: d.texto.trim() }); },
      aporte_borrar() { j.aportes = j.aportes.filter((x) => x.id !== d.id); },
      peticion_responder() {
        if (!d.ok && !limpio(d.respuesta)) falla('Cuéntale cuál es el problema.');
        p.peticion_estado = d.ok ? 'ok' : 'problema'; p.peticion_respuesta = limpio(d.respuesta);
      },
      ajustes() { for (const k of ['nombre', 'fecha', 'lugar', 'mapa', 'autoria', 'votaciones', 'votos_anonimos', 'un_plato', 'orden_modo']) if (k in d) j[k] = d[k]; },
      comensal_nuevo() {
        const n = limpio(d.nombre) || falla('Escribe un nombre.');
        if (j.comensales.some((c) => c.nombre.toLowerCase() === n.toLowerCase())) falla('Ya hay alguien con ese nombre.');
        j.comensales.push({ id: id(), nombre: n, anfitrion: false, color: j.comensales.length % 8, vinculado: false });
      },
      comensal_quitar() {
        abierta();
        j.comensales = j.comensales.filter((c) => c.id !== d.id || c.anfitrion);
        j.platos = j.platos.filter((x) => x.comensal !== d.id); j.aportes = j.aportes.filter((x) => x.comensal !== d.id);
      },
      comensal_liberar() { j.comensales.find((c) => c.id === d.id).vinculado = false; },
      cerrar() {
        if (!j.platos.length) falla('Todavía no hay platos.');
        if (d.orden.length !== j.platos.length) falla('Alguien acaba de cambiar los platos. Vuelve a intentarlo.');
        const o = a === 'cerrar' ? ordenar(j.platos).map((x) => x.id) : d.orden; j.platos.forEach((x) => { x.orden = o.indexOf(x.id) + 1; }); j.estado = 'cerrada';
      },
      ordenar() { acciones.cerrar(); },
      reabrir() { j.platos.forEach((x) => { x.orden = null; }); j.estado = 'abierta'; },
      carta() { if (d.plantilla) j.plantilla = d.plantilla; if (d.formato) j.formato = d.formato; },
      playlist() { j.playlist = d.url; },
      empezar() { j.estado = 'directo'; j.plato_actual = null; j.votando = false; },
      servir() { p.servido ||= new Date().toISOString(); j.plato_actual = p.id; j.votando = false; },
      abrir_votos() { j.votando = true; j.bots.sig = Date.now() + 900; },
      cerrar_votos() { j.votando = false; },
      votar() {
        if (!j.votando || j.plato_actual !== d.id) falla('La votación de este plato está cerrada.');
        if (p.comensal === j.yo) falla('No vale votarse a uno mismo.');
        (j.votos[p.id] ||= {})[j.yo] = d.estrellas;
      },
      terminar() { j.estado = 'terminada'; j.votando = false; j.plato_actual = null; },
      borrar() {},
    };
    acciones[a]();
    if (a === 'borrar') { guarda.pon('demo:' + codigo, null); return { borrada: true }; }
    pon(j);
    return vista(j);
  },
};
