import { html, useState, useEffect } from '../vendor/preact-htm.js';

// Mochuelín, un mochuelo: cabeza plana, cejas blancas muy serias y ojos amarillos.
// Cada comensal es un mochuelo de otro color y con otro complemento.
export const PLUMAS = [
  ['#C4622D', '#8E3F17'], ['#2F8F83', '#1C5F57'], ['#D9489A', '#9C2468'], ['#4F6BD8', '#2F4299'],
  ['#E0A021', '#A36F08'], ['#7E57C2', '#53358A'], ['#5E9E3A', '#3B6B20'], ['#D8443A', '#97241C'],
];
const Gorro = () => html`<g class="m-gorro">
  <path d="M66 50c-19 2-27-22-9-30 2-16 27-20 36-8 10-13 36-8 37 9 18 7 11 31-8 29l-3 17q-26 7-50 0z" fill="#fff" stroke="#2A1533" stroke-width="4" stroke-linejoin="round"/>
  <path d="M68 56q28 7 53 0" fill="none" stroke="#2A1533" stroke-width="3.5" stroke-linecap="round"/></g>`;
const Cascos = () => html`<g><path d="M33 92C30 30 158 30 155 92" fill="none" stroke="#2A1533" stroke-width="9" stroke-linecap="round"/>
  <rect x="17" y="80" width="25" height="40" rx="12" fill="#F2452E" stroke="#2A1533" stroke-width="4"/><rect x="146" y="80" width="25" height="40" rx="12" fill="#F2452E" stroke="#2A1533" stroke-width="4"/></g>`;
const Lazo = () => html`<path d="M94 157l-24-13v27zM94 157l24-13v27z" fill="#F2452E" stroke="#2A1533" stroke-width="4" stroke-linejoin="round"/>`;
const Hoja = () => html`<path d="M94 48c-2-20 12-32 30-32 0 18-10 32-30 32z" fill="#8DB83A" stroke="#2A1533" stroke-width="4" stroke-linejoin="round"/>`;
const Boina = () => html`<g><ellipse cx="90" cy="47" rx="46" ry="15" fill="#2A1533"/><path d="M92 34l4-11" stroke="#2A1533" stroke-width="6" stroke-linecap="round"/></g>`;
const EXTRAS = [Gorro, Cascos, Lazo, Hoja, Boina];

export function Mochuelin({ color = 0, extra = color === 0 ? 0 : 1 + (color % 4), animo = 'normal', clase = '', alt = '' }) {
  const [a, b] = PLUMAS[color % PLUMAS.length];
  const Extra = EXTRAS[extra];
  const dormido = animo === 'dormido';
  const feliz = animo === 'feliz';
  const ojo = (x) => html`<g class=${dormido || feliz ? '' : 'm-ojo'}>
    <circle cx=${x} cy="94" r="25" fill="#fff" stroke="#2A1533" stroke-width="4"/>
    ${dormido ? html`<path d="M${x - 14} 95q14 12 28 0" fill="none" stroke="#2A1533" stroke-width="5" stroke-linecap="round"/>`
      : feliz ? html`<path d="M${x - 14} 99q14 -17 28 0" fill="none" stroke="#2A1533" stroke-width="6" stroke-linecap="round"/>`
      : html`<circle cx=${x} cy="95" r="17" fill="#FFCB1F"/><g class="m-pupila"><circle cx=${x} cy="95" r=${animo === 'sorpresa' ? 7 : 11} fill="#2A1533"/><circle cx=${x + 4} cy="90" r="3.5" fill="#fff"/></g>`}</g>`;
  const ceja = animo === 'sorpresa' ? -9 : feliz || dormido ? -2 : 3;
  return html`<svg class=${'mochuelin m-' + animo + ' ' + clase} viewBox="0 0 188 212" role=${alt ? 'img' : null} aria-label=${alt || null} aria-hidden=${alt ? null : 'true'}>
    <g class="m-cuerpo">
      <path d="M74 196v10M64 206h20M114 196v10M104 206h20" stroke="#E08A00" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path class="m-ala m-ala-i" d="M38 118C14 134 14 168 28 184c14-6 22-26 22-46z" fill=${b} stroke="#2A1533" stroke-width="4" stroke-linejoin="round"/>
      <path class="m-ala m-ala-d" d="M150 118c24 16 24 50 10 66-14-6-22-26-22-46z" fill=${b} stroke="#2A1533" stroke-width="4" stroke-linejoin="round"/>
      <path d="M31 88C30 58 58 46 94 46s64 12 63 42c-1 12-5 18-5 30 8 50-14 82-58 82s-66-32-58-82c0-12-4-18-5-30z" fill=${a} stroke="#2A1533" stroke-width="4.5"/>
      <path d="M94 124c-26 0-37 18-34 40 2 18 14 29 34 29s32-11 34-29c3-22-8-40-34-40z" fill="#FFE9CF"/>
      <path d="M76 146q6 8 12 0M100 146q6 8 12 0M88 162q6 8 12 0M70 164q5 7 10 1M108 165q5 6 10-1M78 179q6 7 12 0M98 179q6 7 12 0" fill="none" stroke=${a} stroke-width="4" stroke-linecap="round"/>
      ${ojo(67)}${ojo(121)}
      <g class="m-cejas" transform=${`translate(0 ${ceja})`}><path d="M36 74q26-12 54 9M152 74q-26-12-54 9" fill="none" stroke="#2A1533" stroke-width="15" stroke-linecap="round"/><path d="M36 74q26-12 54 9M152 74q-26-12-54 9" fill="none" stroke="#fff" stroke-width="8.5" stroke-linecap="round"/></g>
      ${animo === 'feliz' || animo === 'sorpresa'
        ? html`<path d="M82 110h24l-12 20z" fill="#D8443A" stroke="#2A1533" stroke-width="4" stroke-linejoin="round"/><path d="M81 109q13-10 26 0l-13 7z" fill="#FF9B21" stroke="#2A1533" stroke-width="4" stroke-linejoin="round"/>`
        : html`<path d="M82 108q12-9 24 0l-12 17z" fill="#FF9B21" stroke="#2A1533" stroke-width="4" stroke-linejoin="round"/>`}
      <${Extra}/>
    </g></svg>`;
}

// La estrella mochuelín: dormida y gris si no cuenta, despierta y dorada si sí.
const ESTRELLA = 'M50 7c4 0 6 3 8 7l8 17c1 2 2 3 5 3l18 3c8 1 10 7 5 12L81 62c-2 2-2 3-2 6l3 18c1 8-4 11-11 8L54 85c-3-1-5-1-8 0l-17 9c-7 3-12 0-11-8l3-18c0-3 0-4-2-6L6 49c-5-5-3-11 5-12l18-3c3 0 4-1 5-3l8-17c2-4 4-7 8-7z';
export function Estrella({ llena = 1, clase = '' }) {
  const on = llena >= 0.5;
  const g = 'e' + Math.round(llena * 100);
  return html`<svg class=${'estrella ' + (on ? 'on ' : '') + clase} viewBox="0 0 100 100" aria-hidden="true">
    <defs><linearGradient id=${g}><stop offset=${llena} stop-color="#FFCB1F"/><stop offset=${llena} stop-color="#D8CBD9"/></linearGradient></defs>
    <path d=${ESTRELLA} fill=${`url(#${g})`} stroke="#2A1533" stroke-width="4.5" stroke-linejoin="round"/>
    ${on ? html`<circle cx="38" cy="51" r="10" fill="#fff" stroke="#2A1533" stroke-width="3"/><circle cx="62" cy="51" r="10" fill="#fff" stroke="#2A1533" stroke-width="3"/><circle cx="39" cy="52" r="5" fill="#2A1533"/><circle cx="61" cy="52" r="5" fill="#2A1533"/>`
      : html`<path d="M30 51q8 7 16 0M54 51q8 7 16 0" fill="none" stroke="#2A1533" stroke-width="3.5" stroke-linecap="round"/>`}
    <path d="M27 41q12-5 21 4M73 41q-12-5-21 4" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
    <path d="M45 60h10l-5 9z" fill="#F2452E" stroke="#2A1533" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}
export const Estrellas = ({ n }) => html`<span class="estrellas" role="img" aria-label=${`${String(n).replace('.', ',')} de 5 estrellas Mochuelín`}>
  ${[1, 2, 3, 4, 5].map((i) => html`<${Estrella} llena=${Math.max(0, Math.min(1, n - i + 1))}/>`)}</span>`;

const FRASE = ['', 'Se le perdona', 'Se deja comer', 'Muy rico', 'Qué barbaridad', 'De chuparse las plumas'];
export function Votar({ valor, votar }) {
  const [v, setV] = useState(valor || 0);
  useEffect(() => setV(valor || 0), [valor]);
  return html`<div class="votar" role="radiogroup" aria-label="Tu voto">
    <div class="votar-fila">${[1, 2, 3, 4, 5].map((i) => html`<button type="button" role="radio" aria-checked=${v === i} aria-label=${`${i} de 5: ${FRASE[i]}`}
      class=${i <= v ? 'on' : ''} style=${`--i:${i}`} onClick=${() => { setV(i); navigator.vibrate?.(20); votar(i); }}><${Estrella} key=${i <= v} llena=${i <= v ? 1 : 0}/></button>`)}</div>
    <p class="votar-frase" aria-live="polite">${v ? FRASE[v] : 'Reparte tus estrellas Mochuelín'}</p></div>`;
}
