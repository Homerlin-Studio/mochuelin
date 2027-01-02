import { DIBUJOS, dibujoDe, partes } from './dibujos.js';
// Criterio de la casa: de lo fresco y ligero a lo potente, y el dulce al final.
export const CATEGORIAS = {
  principal: [
    ['bocado', '🥟', 'Bocado', 1], ['frio', '🥗', 'Fresco', 2], ['verde', '🥦', 'Verdura', 3],
    ['cuchara', '🥣', 'De cuchara', 4], ['huevo', '🍳', 'Con huevo', 5], ['mar', '🐟', 'Del mar', 6],
    ['arroz', '🍝', 'Pasta o arroz', 7], ['otro', '🍽️', 'Otra cosa', 7.5], ['carne', '🍖', 'Carne', 8], ['queso', '🧀', 'Queso', 9],
  ],
  postre: [
    ['fruta', '🍓', 'Fruta', 1], ['helado', '🍨', 'Helado', 2], ['cremoso', '🍮', 'Cremoso', 3],
    ['otro', '🍬', 'Otra cosa', 3.5], ['masa', '🍰', 'Tarta o masa', 4], ['choco', '🍫', 'Chocolate', 5],
  ],
};
const PISTAS = {
  principal: [
    ['frio', /ensalad|gazpacho|salmorejo|ajoblanco|carpaccio|tartar|ceviche|tiradito|vinagreta|fr[ií]o|aguacate|hummus|sushi|poke/],
    ['bocado', /croquet|tosta|montadit|pintxo|pincho|canap|brocheta|gilda|empanadill|gyoza|bao|buñuel|nacho|taco|mini|bocado|dim sum|rollit/],
    ['cuchara', /sopa|crema de|ramen|caldo|pur[eé]|potaje|lentej|garbanz|fabada|cocido|alubia|guiso|curry/],
    ['arroz', /arroz|paella|risotto|pasta|espagu|macarr|lasa[nñ]|raviol|ñoqui|gnocchi|fideu|noodle|canel[oó]n|pizza/],
    ['mar', /pescad|bacalao|at[uú]n|salm[oó]n|merluza|gamb|langostin|pulpo|calamar|sepia|mejill|almeja|marisc|vieira|boquer|anchoa|sardin|navaja|ostra|chipir/],
    ['huevo', /huevo|tortilla|revuelto|quiche/],
    ['carne', /carne|pollo|ternera|cerdo|solomillo|costill|cordero|pato|alb[oó]ndig|hamburgues|jam[oó]n|chorizo|carriller|rabo|secreto|pluma|conejo|\bpresa\b|morcilla|chulet/],
    ['queso', /queso|fondue|provolone|raclette|burrata|camembert/],
    ['verde', /verdur|berenjen|calabac|alcachof|esp[aá]rrag|setas|champi|pimient|tomate|coliflor|br[oó]coli|calabaza|patata|puerro|pisto|vegan/],
  ],
  postre: [
    ['choco', /choco|brownie|coulant|cacao|trufa|nutella/],
    ['helado', /helado|sorbete|granizad|polo|semifr/],
    ['fruta', /fruta|fresa|mango|pi[nñ]a|naranja|lim[oó]n|manzana|melocot|pera|macedonia|frutos rojos|melon|mel[oó]n|sand[ií]a/],
    ['masa', /tarta|bizcoch|torrij|hojaldre|galleta|pastel|churro|crep|gofre|donut|cheesecake/],
    ['cremoso', /flan|natilla|crema|mousse|arroz con leche|tiramis|panna|yogur|cuajada|pudin|leche/],
  ],
};
export function adivinar(tipo, titulo) {
  const dib = dibujoDe(tipo, titulo); const suya = dib && DIBUJOS[dib][tipo === 'postre' ? 2 : 1]; if (suya) return suya;
  const t = (titulo || '').toLowerCase();
  const p = PISTAS[tipo].find(([, re]) => re.test(t));
  return p ? p[0] : null;
}
// Donde lo que se deduce de la palabra suelta no es lo mejor
const SUELTAS = { principal: { Falafel: 'bocado', Carpaccio: 'frio' }, postre: { 'Buñuelos': 'masa', Queso: 'cremoso' } };
/** En qué parte del menú va: lo dice «¿Qué plato es?»; si no, el nombre del plato y, si tampoco, «otro». */
export const sitio = (tipo, clase, titulo) => SUELTAS[tipo][clase] || (clase && adivinar(tipo, clase)) || adivinar(tipo, titulo) || 'otro';
export const categoria = (tipo, id) => CATEGORIAS[tipo].find((c) => c[0] === partes(id).cat) || CATEGORIAS[tipo].find((c) => c[0] === 'otro');
const FUERTE = /picant|frit|brasa|asad|salsa|trufa|ahumad|estofad|horno|especiad/;
export function ordenar(platos) {
  const peso = (p) => (p.tipo === 'postre' ? 100 : 0) + categoria(p.tipo, p.categoria)[3]
    + (FUERTE.test((p.titulo + ' ' + (p.como_comer || '')).toLowerCase()) ? 0.4 : 0);
  return [...platos].sort((a, b) => peso(a) - peso(b) || (a.id < b.id ? -1 : 1));
}
// Podio: media, luego más cincos, luego más votos. Si todo coincide, comparten puesto.
export function clasificar(platos) {
  const v = platos.filter((p) => p.n_votos > 0)
    .sort((a, b) => b.media - a.media || b.cincos - a.cincos || b.n_votos - a.n_votos);
  let puesto = 0;
  return v.map((p, i) => {
    const q = v[i - 1];
    if (!q || q.media !== p.media || q.cincos !== p.cincos || q.n_votos !== p.n_votos) puesto = i + 1;
    return { ...p, puesto };
  });
}
