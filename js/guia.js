// Cómo funciona Mochuelín: primero la idea y después los pasos de invitados y anfitriones.
// Los nombres de los botones van entre «» y tienen que coincidir con los de las pantallas (lo comprueba tests/guia.mjs).
import { html, useState } from '../vendor/preact-htm.js';
import { Hoja, cx } from './piezas.js';
import { Mochuelin, Estrellas } from './mochuelin.js';
import { svg } from './dibujos.js';
import { medalla } from './recuerdo.js';

// ── ilustraciones, con las mismas piezas que la aplicación ──
const Dib = ({ id }) => html`<span class="dibujo" dangerouslySetInnerHTML=${{ __html: svg(id) }}></span>`;
const Plato = ({ id }) => html`<span class="g-plato"><${Dib} id=${id}/></span>`;
const Vinilo = () => html`<span class="vinilo mini g-gira"><i></i></span>`;
const Med = ({ id }) => html`<span class="medalla" dangerouslySetInnerHTML=${{ __html: medalla(id) }}></span>`;
const Buho = ({ de, animo }) => html`<${Mochuelin} de=${de} animo=${animo}/>`;
const Icono = ({ d, children }) => html`<svg class="g-icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d && html`<path d=${d}/>`}${children}</svg>`;
const Boton = ({ t, c }) => html`<span class=${cx('g-boton', c)}>${t}</span>`;
const Podio = () => html`<span class="g-podio"><i>2</i><i>1</i><i>3</i></span>`;
const Foto = () => html`<span class="g-foto"><span><${Buho} de="flamenca-7" animo="feliz"/><${Buho} de="rockero-3" animo="feliz"/></span></span>`;
const Carta = () => html`<span class="g-carta"><b>Menú</b><i></i><i></i><i></i><i></i></span>`;

const D = { // cada dibujo, con su color de fondo
  sobre: ['#FFD3DF', html`<${Icono} d="M3 6h18v12H3zM3.500 6.500 12 13l8.500-6.500"/>`],
  alergia: ['#FFF3C9', html`<span class="g-emoji">⚠️</span>`],
  plato: ['#BFE3D9', html`<${Plato} id="croquetas"/>`],
  clase: ['#FFF3C9', html`<span class="g-emoji">✋</span>`],
  tapa: ['#FFD98A', html`<${Plato} id="campana"/>`],
  cancion: ['#D9CCF2', html`<${Vinilo}/>`],
  pide: ['#FFD98A', html`<span class="g-emoji">🙋</span>`],
  despensa: ['#FFD3DF', html`<${Dib} id="vino"/>`],
  campana: ['#FFE07A', html`<${Icono}><path d="M12 3.200a6 6 0 0 1 6 6c0 5 2 6.600 2 7.300H4c0-.7 2-2.300 2-7.300a6 6 0 0 1 6-6Z"/><path d="M10 20a2.200 2.200 0 0 0 4 0"/><circle cx="18.500" cy="5" r="3.500" fill="#E63B24" stroke="none"/><//>`],
  baja: ['#E4D9E6', html`<${Buho} de="pina-6" animo="dormido"/>`],
  telon: ['#4A2E66', html`<${Plato} id="paella"/>`],
  vota: ['#4A2E66', html`<${Estrellas} n=${4}/>`],
  premio: ['#4A2E66', html`<${Med} id="loco"/>`],
  podio: ['#FFF3C9', html`<${Podio}/>`],
  foto: ['#FFF3C9', html`<${Foto}/>`],
  monta: ['#FFD3DF', html`<${Buho} de="chef" animo="feliz"/>`],
  reglas: ['#BFE3D9', html`<${Icono}><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/><//>`],
  responde: ['#FFD98A', html`<${Boton} t="Sin problema" c="verde"/>`],
  mesa: ['#D9CCF2', html`<${Buho} de="flamenca-7"/>`],
  carta: ['#BFE3D9', html`<${Carta}/>`],
  disco: ['#4A2E66', html`<${Vinilo}/>`],
};

// ── pasos: [dibujo, título, texto] ──
const PASOS = {
  invitado: {
    antes: [
      ['sobre', 'Siéntate a la mesa', 'Abre la invitación, entra con tu cuenta y toca tu nombre. Si no sale, toca «No estoy».'],
      ['alergia', 'Di qué no puedes comer', 'Tu mesa lo verá con tu nombre. Lo cambias cuando quieras en el menú o en «Tu cuenta».'],
      ['plato', 'Apunta tu plato', 'Toca «Añadir mi plato» y ponle nombre. Si quieres, añade una foto y cuenta cómo se come.'],
      ['clase', 'Di qué plato es', 'Croquetas, ensalada, pollo… No puede haber dos iguales: si ya hay uno, te avisa y lo cambias. Con eso Mochuelín lo coloca en el menú.'],
      ['tapa', 'Guarda la sorpresa', 'Tu foto, cómo se come y lo que el nombre no cuente esperan bajo una campana. Se abre cuando se sirve tu plato. Si la cena no es anónima, la foto y cómo se come se ven desde el principio.'],
      ['cancion', 'Ponle su canción', 'Búscala por título o artista. Será sorpresa: nadie la oye hasta que se sirva tu plato.'],
      ['pide', 'Pide lo que te haga falta', '¿Horno, una fuente? Marca «Necesito algo del anfitrión» en tu plato y te responderá.'],
      ['despensa', 'Suma a la despensa', 'Bebida, hielo, picoteo… Escríbelo en «Despensa». No entra en el concurso.'],
      ['campana', 'Mira la campanita', 'Ahí está todo lo que pasa en la mesa. Desliza un aviso para eliminarlo.'],
      ['baja', '¿Al final no puedes ir?', 'En «Mesa», toca «No puedo ir: causar baja» y cuenta por qué. Tus platos se retiran.'],
    ],
    durante: [
      ['telon', 'Cada plato, a su hora', 'El anfitrión los sirve uno a uno, con su canción. Los que van bajo una campana se destapan en ese momento.'],
      ['vota', 'Reparte estrellas', 'De 1 a 5 estrellas Mochuelín cuando se abra la votación. A tu plato no puedes votarle.'],
      ['premio', 'Elige los especiales', 'Mejor maridaje, mejor presentación y plato más loco. Se votan después del último plato.'],
    ],
    despues: [
      ['podio', 'Descubre el podio', 'Primer, segundo y tercer puesto, y los tres premios especiales.'],
      ['foto', 'Llévate el recuerdo', 'Resumen animado, vídeo, menú para imprimir y todas las canciones de la noche.'],
    ],
  },
  anfitrion: {
    antes: [
      ['monta', 'Monta la jornada', 'Toca «Montar una jornada» y pon nombre, día, hora y dirección.'],
      ['reglas', 'Pon las reglas', 'Si se sabe de quién es cada plato o se descubre al final, votos secretos, cuántos platos y quién los ordena. Luego se cambian en «Ajustes».'],
      ['sobre', 'Invita a tu gente', 'En «Mesa», toca «Invitar» y manda el enlace o enseña el código QR.'],
      ['plato', 'Pon también tu plato', 'Tú también cocinas y concursas: «Añadir mi plato». No se repite ninguno, y tampoco tú sabes qué hay bajo cada campana.'],
      ['responde', 'Responde a lo que te piden', 'Lo verás en «Te piden». Contesta «Sin problema» o «Hay un problema».'],
      ['campana', 'Da un toque a quien falta', '«Recordar a quien falta» avisa solo a quien no tiene plato. Mochuelín también lo hace 5 días y 1 día antes.'],
      ['mesa', 'Cuida la mesa', 'Mira las alergias. Toca a un invitado para liberar su nombre o quitarlo de la mesa.'],
      ['carta', 'Cierra el menú y elige la carta', 'Con todos los platos, toca «Cerrar el menú» y Mochuelín los ordena. Elige diseño y descárgala para imprimir.'],
    ],
    durante: [
      ['telon', 'Que empiece la jornada', 'Con todos sentados, toca «¡Que empiece la jornada!» y saca el primer plato. Si va con campana, se abre en todos los móviles.'],
      ['disco', 'Pon su canción', 'Dale al play en cada plato. Suena en tu móvil: conéctalo a un altavoz.'],
      ['vota', 'Abre y cierra los votos', 'Cuando lo hayáis probado, «Abrir la votación». Cuando voten todos, ciérrala y saca el siguiente.'],
      ['premio', 'Lanza las votaciones especiales', 'Tras el último plato, toca «Votaciones especiales» y espera a que voten todos.'],
    ],
    despues: [
      ['podio', 'Haz la entrega de premios', 'Toca «Entrega de premios» y se descubre el podio en todos los móviles.'],
      ['foto', 'Haz la foto recuerdo', 'Juntaos, haz la foto y toca «Crear el recuerdo». Lo recibe toda la mesa.'],
    ],
  },
};
const FASES = [['antes', 'Antes de la cena'], ['durante', 'Durante la cena'], ['despues', 'Después de la cena']];

export function Guia({ rol = 'invitado', dentro }) {
  const [r, setR] = useState(rol); let n = 0;
  return html`<div class="guia-uso">
    <section class="g-idea"><${Mochuelin} animo="feliz" clase="guia"/><h2>Una cena con banda sonora</h2>
      <p>Cada persona lleva un plato y elige la canción que mejor le va. Se sirven de uno en uno, con su música, y entre todos decidís cuál se lleva la gloria.</p>
      <ul class="g-trio"><li><span><${Plato} id="croquetas"/></span><b>Tu plato</b></li><li><span><${Vinilo}/></span><b>Su canción</b></li><li><span><${Med} id="uno"/></span><b>El podio</b></li></ul>
      <p><b>El objetivo:</b> cenar, reíros y llevaros un buen recuerdo. Mochuelín se ocupa de organizarlo.</p></section>
    <div class="formatos g-rol" role="group" aria-label="¿Qué eres en la jornada?">${[['invitado', 'Soy invitado'], ['anfitrion', 'Soy anfitrión']].map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${r === k} class=${r === k ? 'on' : ''} onClick=${() => setR(k)}>${t}</button>`)}</div>
    ${FASES.map(([f, t]) => html`<section key=${r + f} class=${'g-fase ' + f}><h2>${t}</h2><ol>${PASOS[r][f].map(([d, h, x]) => html`<li key=${h}><span class="g-dibujo" style=${`background:${D[d][0]}`} aria-hidden="true">${D[d][1]}<i>${++n}</i></span><div><h3>${h}</h3><p>${x}</p></div></li>`)}</ol></section>`)}
    <section class="g-trucos"><h2>Dos consejos</h2><ul><li><b>Instala Mochuelín</b> en la pantalla de inicio del móvil. Se abre como una app más.</li><li><b>Activa los avisos.</b> Sabrás quién se apunta, qué platos llegan y cuándo es la cena.</li></ul></section>
    ${!dentro && html`<a class="boton gordo noche" href="#/ejemplo">Ver un recuerdo de ejemplo</a>`}</div>`;
}
/** Enlace discreto que abre la guía encima de lo que se esté haciendo */
export function Ayuda({ rol }) {
  const [ve, setVe] = useState(false);
  return html`<button type="button" class="ayuda" onClick=${() => setVe(true)}><i aria-hidden="true">?</i>Cómo funciona</button>${ve && html`<${Hoja} titulo="Cómo funciona" cerrar=${() => setVe(false)}><${Guia} rol=${rol} dentro/><//>`}`;
}
