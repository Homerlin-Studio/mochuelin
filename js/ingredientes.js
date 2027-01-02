// Ingredientes principales de un plato: sugerencias, elección (de uno a tres) y aviso si otro plato de la mesa ya lleva lo mismo. Los demás no los ven nunca.
import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { api, llave } from './api.js';
import { y } from './piezas.js';

export const MAXIMO = 3;
// Las primeras de cada lista son las que se ofrecen de entrada; las demás salen al escribir o si están en el título.
const SUGERENCIAS = {
  principal: [['🍗', 'Pollo'], ['🥩', 'Ternera'], ['🐖', 'Cerdo'], ['🐟', 'Bacalao'], ['🍣', 'Salmón'], ['🦐', 'Gambas'], ['🍚', 'Arroz'], ['🍝', 'Pasta'], ['🥔', 'Patata'], ['🥚', 'Huevo'], ['🧀', 'Queso'], ['🍄', 'Setas'],
    ['🐑', 'Cordero'], ['🦆', 'Pato'], ['🦃', 'Pavo'], ['🐇', 'Conejo'], ['🥓', 'Jamón'], ['🌭', 'Chorizo'], ['🥩', 'Carrillera'], ['🥩', 'Solomillo'], ['🐟', 'Atún'], ['🐟', 'Merluza'], ['🐟', 'Anchoas'], ['🐟', 'Sardinas'], ['🐙', 'Pulpo'], ['🦑', 'Calamares'], ['🦑', 'Sepia'],
    ['🦪', 'Mejillones'], ['🐚', 'Almejas'], ['🦞', 'Langostinos'], ['🦀', 'Cangrejo'], ['🫘', 'Garbanzos'], ['🫘', 'Lentejas'], ['🫘', 'Alubias'], ['🍅', 'Tomate'], ['🍆', 'Berenjena'], ['🥒', 'Calabacín'], ['🎃', 'Calabaza'], ['🫑', 'Pimientos'], ['🥦', 'Brócoli'], ['🥦', 'Coliflor'],
    ['🌿', 'Espárragos'], ['🌿', 'Alcachofas'], ['🥬', 'Espinacas'], ['🥬', 'Puerro'], ['🧅', 'Cebolla'], ['🥕', 'Zanahoria'], ['🥑', 'Aguacate'], ['🫒', 'Aceitunas'], ['🌽', 'Maíz'], ['🟩', 'Tofu'], ['🥒', 'Pepino'], ['🍞', 'Pan'], ['🥭', 'Mango'], ['🍎', 'Manzana']],
  postre: [['🍫', 'Chocolate'], ['🍓', 'Fresas'], ['🍋', 'Limón'], ['🍎', 'Manzana'], ['🧀', 'Queso'], ['🥛', 'Nata'], ['🍪', 'Galleta'], ['☕', 'Café'], ['🍌', 'Plátano'], ['🥥', 'Coco'],
    ['🍊', 'Naranja'], ['🍍', 'Piña'], ['🥭', 'Mango'], ['🍐', 'Pera'], ['🍑', 'Melocotón'], ['🍒', 'Cerezas'], ['🫐', 'Arándanos'], ['🫐', 'Frutos rojos'], ['🍉', 'Sandía'], ['🍈', 'Melón'], ['🌰', 'Almendra'], ['🌰', 'Avellanas'], ['🌰', 'Nueces'], ['🟢', 'Pistacho'], ['🍯', 'Miel'], ['🍮', 'Caramelo'],
    ['🍮', 'Dulce de leche'], ['🥛', 'Leche'], ['🥛', 'Yogur'], ['🥚', 'Huevo'], ['🍚', 'Arroz'], ['🍞', 'Pan'], ['🎃', 'Calabaza'], ['🥕', 'Zanahoria'], ['🟤', 'Canela'], ['🍵', 'Té matcha'], ['🍇', 'Uvas']],
};
// «Gambas», «gamba» y «GAMBA» son lo mismo; «queso de cabra» contiene «queso».
const raiz = (t) => t.length < 4 ? t : t.replace(/(?<=[^aeiou])es$|s$/, '').replace(/(?<=[^aeiou])e$/, '').replace(/z$/, 'c');
const clave = (t) => ' ' + (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean).map(raiz).join(' ') + ' ';
const TODOS = [...new Map([...SUGERENCIAS.principal, ...SUGERENCIAS.postre].map(([e, t]) => [clave(t), { e, t, k: clave(t) }])).values()];
const emoji = (t) => { const k = clave(t); return (TODOS.find((s) => s.k === k) || TODOS.find((s) => k.includes(s.k)))?.e || ''; };
const enTitulo = (titulo) => { const k = clave(titulo); return TODOS.filter((s) => k.includes(s.k)).map((s) => s.t); };
/** Añade uno escrito a mano: sin repetir y como mucho tres. */
export const sumar = (lista, t) => { const n = (t || '').replace(/\s+/g, ' ').trim().slice(0, 30).trim(); const k = clave(n); if (!k.trim() || lista.length >= MAXIMO || lista.some((x) => clave(x) === k)) return lista; return [...lista, TODOS.find((s) => s.k === k)?.t || n[0].toUpperCase() + n.slice(1)]; };

/** Cuáles de estos lleva ya otro plato. Solo para la jornada de prueba: en las de verdad lo dice la base de datos (jg_repetidos). */
export const coinciden = (lista, otros) => lista.filter((m) => { const k = clave(m); return otros.some((p) => clave(p.titulo).includes(k) || (p.ingredientes || []).map(clave).some((s) => s.includes(k) || k.includes(s))); });

const conQue = (l) => y(l.map((t) => t.toLowerCase()));
export const avisoRepetido = (l) => `Ya hay un plato con ${conQue(l)}. Conviene cambiar para no repetir`;
/** Aviso mientras se apunta el plato. No dice qué plato es ni de quién, y deja seguir. */
export function Repetido({ codigo, lista, rev }) {
  const [l, setL] = useState([]); const firma = lista.join('|');
  useEffect(() => { let v = true; if (!lista.length) { setL([]); return; } api(codigo).repetidos(codigo, llave(codigo), lista).then((r) => v && setL(r)).catch(() => {}); return () => { v = false; }; }, [firma, rev]);
  const hay = l.filter((t) => lista.includes(t));
  return html`<div role="status">${hay.length > 0 && html`<p class="repe" key=${hay.join()}><i aria-hidden="true">👀</i><span><b>Ya hay un plato con ${conQue(hay)}</b>Conviene cambiar para no repetir, pero tú decides.</span></p>`}</div>`;
}
/** «texto» es lo que se está escribiendo: lo guarda quien usa el campo, para no perderlo si no se toca «Añadir». */
export function ElegirIngredientes({ tipo, titulo, lista, pon, texto, ponTexto }) {
  const lleno = lista.length >= MAXIMO; const k = clave(texto).trim(); const puestos = lista.map(clave);
  const deTitulo = enTitulo(titulo); const base = SUGERENCIAS[tipo].map(([, t]) => t);
  const ofrece = [...new Set(k ? TODOS.filter((s) => s.k.includes(' ' + k)).map((s) => s.t) : [...deTitulo, ...base.slice(0, 12)])].filter((t) => !puestos.includes(clave(t))).slice(0, 12);
  const anade = (t) => { pon(sumar(lista, t)); ponTexto(''); };
  return html`<fieldset class="chips ingredientes-campo"><legend>Ingredientes principales <small>uno obligatorio, hasta tres</small></legend>
    ${lista.map((t) => html`<button type="button" key=${'p' + t} class="on" aria-label=${'Quitar ' + t} onClick=${() => pon(lista.filter((x) => x !== t))}>${emoji(t)} ${t} <span aria-hidden="true">✕</span></button>`)}
    ${!lleno && ofrece.map((t) => html`<button type="button" key=${t} aria-label=${'Añadir ' + t} onClick=${() => anade(t)}>${emoji(t)} ${t}</button>`)}
    ${!lleno && html`<div class="sumar"><input aria-label="Otro ingrediente" maxlength="30" autocomplete="off" enterkeyhint="done" placeholder="Busca o escribe otro" value=${texto} onInput=${(e) => ponTexto(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); anade(texto); } }}/><button type="button" class="boton" disabled=${!texto.trim()} onClick=${() => anade(texto)}>Añadir</button></div>`}
    <p class="flojo">${lleno ? 'Ya tienes tres. Toca uno para quitarlo.' : 'No los verá nadie. Solo sirven para avisar si se repite un plato.'}</p></fieldset>`;
}
