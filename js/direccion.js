// Sugerencias de direcciones de España: CartoCiudad (Instituto Geográfico Nacional), gratis y sin clave.
const FUERA = 'municipio,provincia,comunidad autonoma,poblacion,toponimo,carretera,expendeduria,punto_recarga_electrica,ngbe';
const MENUDAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'i', 'en', 'a', 'al', 'da', 'do', 'dos', 'das', 'els', 'les', 'd', 'l']);
const bonito = (t) => t.toLowerCase().replace(/[\p{L}\d]+/gu, (p, i) => (i && MENUDAS.has(p) ? p : p[0].toUpperCase() + p.slice(1)));
function ficha(x) {
  let calle = x.address.replace(/,[^,]*$/, '').trim(); const via = x.tip_via || '';
  if (via && calle.startsWith(`${via} ${via} `)) calle = calle.slice(via.length + 1); // «GRAN VIA GRAN VIA 2»
  const ciudad = x.poblacion && x.poblacion !== x.muni ? `${x.poblacion}, ${x.muni}` : x.muni;
  const conNumero = x.type === 'portal' && x.portalNumber > 0;
  return { id: x.id + x.address, calle: bonito(calle), zona: [conNumero && x.postalCode, ciudad].filter(Boolean).join(' '), provincia: x.province, conNumero };
}
const llano = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const VIA = /^(c\/|calle|avenida|avda|av|plaza|pza|paseo|ronda|rambla|carrer|camino|cami|travesia|glorieta|rua|kalea|urbanizacion|carretera|pasaje|passeig|placa|avinguda)\b/;
async function pide(q, signal, municipio) {
  const r = await fetch('https://www.cartociudad.es/geocoder/api/geocoder/candidates?' + new URLSearchParams({ q, limit: 12, no_process: FUERA, ...(municipio && { municipio_filter: municipio }) }), { signal });
  if (!r.ok) throw new Error('CartoCiudad ' + r.status);
  return r.json();
}
export async function sugiere(q, signal) {
  // «gran vía 28 madrid»: CartoCiudad acierta mucho más con la ciudad aparte y con el tipo de vía delante
  const [, calle = q, numero, ciudad] = q.match(/^(.*?\s(\d+)\s*[a-z]?)[,\s]+(?:\d{5}\s+)?(\p{L}[\p{L}\s.'’-]{2,})$/iu) || q.match(/^(.*?\s(\d+))\s*$/) || [];
  const idas = [pide(q, signal)];
  if (ciudad) idas.push(pide(calle, signal, ciudad.trim()));
  if (!VIA.test(llano(q))) idas.push(pide('calle ' + q, signal));
  const vueltas = await Promise.allSettled(idas); const bien = vueltas.filter((x) => x.status === 'fulfilled');
  if (!bien.length) throw vueltas[0].reason;
  const vistas = new Set(); const c = ciudad && llano(ciudad.trim());
  let l = bien.flatMap((x) => x.value).filter((x) => x.address && x.muni && !vistas.has(x.id + x.address) && vistas.add(x.id + x.address));
  const enCiudad = (x) => [x.muni, x.poblacion].some((m) => m && llano(m).startsWith(c));
  if (c && l.some(enCiudad)) l = l.filter(enCiudad);
  const nombre = llano(calle).replace(/\d+\s*[a-z]?$/, '').replace(VIA, '').trim();
  const nota = (x) => (numero && x.portalNumber === +numero ? 4 : 0) + (x.extension ? 0 : 1) + (llano(x.address).replace(VIA, '').trim().startsWith(nombre + ' ') ? 2 : 0);
  l = l.map((x, i) => [x, nota(x), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([x]) => ficha(x));
  const puestas = new Set();
  return l.filter((x) => { const k = x.calle + x.zona; return !puestas.has(k) && puestas.add(k); }).slice(0, 6);
}
export const enTexto = (d) => `${d.calle}, ${d.zona}`;
