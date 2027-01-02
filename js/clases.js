// Qué plato es cada uno: en una jornada no puede haber dos de la misma clase.
// La lista se copia en la base de datos, que es quien decide: al cambiarla, crea una migración con «jornadas.clases» al día (tests/clases.mjs lo comprueba).
// [emoji, clase, otras palabras que la delatan]
export const CLASES = [
  ['🥟', 'Croquetas', 'croqueton'], ['🍳', 'Tortilla', 'tortillita'], ['🥗', 'Ensalada', 'ensaladilla'], ['🍚', 'Arroz', 'paella,risotto,arroces'], ['🍝', 'Pasta', 'espagueti,spaghetti,macarron,lasana,canelon,ravioli,noqui,gnocchi,tallarin,fideua,noodle,carbonara'], ['🍕', 'Pizza', 'focaccia'],
  ['🍗', 'Pollo', 'pollito,alitas'], ['🥩', 'Ternera', 'vaca,buey,entrecot,chuleton,roast beef'], ['🐖', 'Cerdo', 'cochinillo,lechon,costilla,secreto iberico,presa iberica,pluma iberica'], ['🐟', 'Bacalao', ''], ['🍣', 'Salmón', ''], ['🦐', 'Gambas', 'gambon,langostino,carabinero'], ['🍲', 'Guiso', 'estofado,cocido,potaje,fabada,callo'], ['🍔', 'Hamburguesa', 'burger'],
  ['🥪', 'Tosta', 'tostada,montadito,pintxo,pincho,canape,bruschetta'], ['🥟', 'Empanada', 'empanadilla'], ['🥧', 'Quiche', ''], ['🥣', 'Sopa', 'caldo,ramen'], ['🥣', 'Crema', 'pure,vichyssoise'], ['🍅', 'Gazpacho', 'salmorejo'], ['🥣', 'Ajoblanco', ''], ['🍛', 'Curry', ''], ['🧆', 'Albóndigas', ''], ['🌮', 'Tacos', 'fajita,burrito,quesadilla,nacho,enchilada'], ['🥟', 'Gyozas', 'dumpling,dim sum,wonton'], ['🥟', 'Bao', ''], ['🍣', 'Sushi', 'maki,nigiri'], ['🐟', 'Ceviche', 'tiradito'], ['🥩', 'Tartar', 'tartare,steak tartar'], ['🥩', 'Carpaccio', ''], ['🍢', 'Brochetas', 'pincho moruno'], ['🫒', 'Gildas', ''], ['🧆', 'Falafel', ''], ['🧆', 'Hummus', 'humus'], ['🥑', 'Guacamole', ''], ['🫕', 'Fondue', 'raclette'],
  ['🥩', 'Carrillera', ''], ['🥩', 'Solomillo', ''], ['🥩', 'Rabo de toro', ''], ['🐑', 'Cordero', 'lechazo,cabrito'], ['🦆', 'Pato', 'magret,confit'], ['🦃', 'Pavo', ''], ['🐇', 'Conejo', ''], ['🥓', 'Jamón', ''], ['🌭', 'Chorizo', ''], ['🌭', 'Morcilla', ''], ['🌭', 'Salchichas', ''],
  ['🐟', 'Atún', 'bonito,marmitako'], ['🐟', 'Merluza', ''], ['🐟', 'Lubina', ''], ['🐟', 'Dorada', ''], ['🐟', 'Rape', ''], ['🐟', 'Trucha', ''], ['🐟', 'Anchoas', 'boquerones'], ['🐟', 'Sardinas', ''], ['🐙', 'Pulpo', ''], ['🦑', 'Calamares', 'chipiron'], ['🦑', 'Sepia', ''], ['🦪', 'Mejillones', 'tigres'], ['🐚', 'Almejas', ''], ['🐚', 'Vieiras', 'zamburina'], ['🦪', 'Ostras', ''], ['🦀', 'Cangrejo', 'txangurro,centollo'],
  ['🥚', 'Huevos', ''], ['🥔', 'Patatas', 'patatas bravas'], ['🧀', 'Queso', 'provolone,burrata,camembert'], ['🍄', 'Setas', 'champinon,boletus'], ['🫘', 'Garbanzos', ''], ['🫘', 'Lentejas', ''], ['🫘', 'Alubias', 'judias'], ['🍅', 'Tomate', ''], ['🍆', 'Berenjena', 'musaka,moussaka'], ['🥒', 'Calabacín', ''], ['🎃', 'Calabaza', ''], ['🫑', 'Pimientos', ''], ['🥦', 'Brócoli', ''], ['🥦', 'Coliflor', ''], ['🌿', 'Espárragos', ''], ['🌿', 'Alcachofas', ''], ['🥬', 'Espinacas', ''], ['🥬', 'Puerros', ''], ['🥕', 'Pisto', 'ratatouille'], ['🥑', 'Aguacate', ''], ['🍞', 'Migas', ''],
  ['🍰', 'Tarta', 'cheesecake,pastel'], ['🍮', 'Flan', ''], ['🍨', 'Helado', 'sorbete,granizado'], ['🍫', 'Brownie', ''], ['🍫', 'Coulant', ''], ['🍓', 'Fruta', 'macedonia'], ['☕', 'Tiramisú', ''], ['🍫', 'Mousse', ''], ['🍮', 'Natillas', ''], ['🍚', 'Arroz con leche', ''], ['🍞', 'Torrijas', ''], ['🍪', 'Galletas', 'cookie'], ['🧁', 'Bizcocho', 'magdalena,muffin,cupcake'], ['🥞', 'Crepes', 'creps,tortitas,filloa'], ['🥐', 'Hojaldre', 'milhojas'],
  ['🍫', 'Chocolate', ''], ['🍫', 'Trufas', ''], ['🍩', 'Churros', ''], ['🍩', 'Buñuelos', ''], ['🍩', 'Rosquillas', 'donut'], ['🧇', 'Gofres', ''], ['🍮', 'Panna cotta', ''], ['🍮', 'Crema catalana', ''], ['🥛', 'Yogur', ''], ['🥛', 'Cuajada', ''], ['🍮', 'Gelatina', ''], ['🍓', 'Fresas', ''], ['🍍', 'Piña', ''], ['🍎', 'Manzana', ''], ['🍐', 'Peras', ''], ['🍑', 'Melocotón', ''], ['🥭', 'Mango', ''], ['🍊', 'Naranja', ''], ['🍋', 'Limón', ''], ['🍌', 'Plátano', ''], ['🍉', 'Sandía', ''], ['🍈', 'Melón', ''],
].map(([e, t, otras]) => ({ e, t, otras: otras ? otras.split(',') : [] }));
// Las que se ofrecen de entrada
export const PRIMERAS = {
  principal: ['Croquetas', 'Tortilla', 'Ensalada', 'Arroz', 'Pasta', 'Pollo', 'Ternera', 'Cerdo', 'Salmón', 'Bacalao', 'Gambas', 'Guiso', 'Tosta', 'Empanada', 'Hamburguesa', 'Pizza'],
  postre: ['Tarta', 'Flan', 'Helado', 'Brownie', 'Coulant', 'Fruta', 'Tiramisú', 'Mousse', 'Natillas', 'Arroz con leche', 'Torrijas', 'Galletas', 'Bizcocho'],
};
// Sin tildes, mayúsculas ni plurales. Igual que jornadas.raiz.
const raiz = (t) => t.length < 4 ? t : t.replace(/([^aeiou])es$|s$/, '$1').replace(/([^aeiou])e$/, '$1').replace(/z$/, 'c');
export const clave = (t) => ' ' + (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean).map(raiz).join(' ') + ' ';
const PALABRAS = CLASES.flatMap((c) => [c.t, ...c.otras].map((p) => ({ t: c.t, k: clave(p) })));
/** La clase conocida que antes aparece en un texto: «Croquetas de pollo» son croquetas. Igual que jornadas.clase_conocida. */
export function conocida(texto) {
  const k = clave(texto); let m = null;
  for (const p of PALABRAS) { const en = k.indexOf(p.k); if (en >= 0 && (!m || en < m.en || (en === m.en && p.k.length > m.k.length))) m = { ...p, en }; }
  return m?.t || null;
}
/** Lo que se escribe a mano: una clase conocida o, si no, lo que va antes de «de», «con»… Igual que jornadas.clase_de. */
export function claseDe(texto) {
  const n = (texto || '').replace(/\s+/g, ' ').trim(); if (!clave(n).trim()) return null;
  const c = conocida(n); if (c) return c;
  const s = n.replace(/ (de|del|con|al|a|en|sobre|y|sin) .*$/i, '').slice(0, 30).trim(); return s[0].toUpperCase() + s.slice(1);
}
export const misma = (a, b) => !!a && !!b && clave(a) === clave(b);
export const emoji = (t) => CLASES.find((c) => c.t === t)?.e || '🍽️';
