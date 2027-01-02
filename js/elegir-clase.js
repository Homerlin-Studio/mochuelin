// «¿Qué plato es?»: se elige uno solo y, si ya hay otro igual en la jornada, hay que cambiarlo.
// Aquí no se sabe qué han apuntado los demás: se pregunta a la base de datos al elegir y, al guardar, decide ella.
import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { api, llave } from './api.js';
import { CLASES, PRIMERAS, clave, conocida, claseDe, misma, emoji } from './clases.js';

export const repetida = (codigo, d, plato) => api(codigo).repetida(codigo, llave(codigo), d.clase || null, d.titulo, plato?.id || null).then((r) => r.repetida);
export const yaHay = (t) => `Ya hay «${t}» en esta jornada.`;
/** «clase»: la elegida o reconocida. «texto»: lo que se está escribiendo; lo guarda quien usa el campo, para no perderlo si no se toca «Poner». */
export function ElegirClase({ codigo, rev, tipo, titulo, clase, sola, plato, pon, texto, ponTexto }) {
  const [mal, setMal] = useState(null); const suya = conocida(titulo); const k = clave(texto).trim();
  useEffect(() => { let v = true; setMal(null); if (clase || suya) repetida(codigo, { clase, titulo }, plato).then((t) => v && setMal(t)).catch(() => {}); return () => { v = false; }; }, [clase, suya, rev]);
  const elige = (t) => { const c = claseDe(t); if (c) { pon(c); ponTexto(''); } };
  const lista = k ? CLASES.filter((c) => [c.t, ...c.otras].some((p) => clave(p).includes(' ' + k))).map((c) => c.t).slice(0, 12) : PRIMERAS[tipo];
  return html`<fieldset class="chips clase-campo"><legend>¿Qué plato es? <small>obligatorio</small></legend>
    ${!clase && html`<p class="flojo">Elige solo uno. La mesa no lo ve: sirve para no repetir platos y para ordenar el menú.</p>`}
    ${clase ? html`<button type="button" class="on" aria-label=${`${clase}. Cambiar`} onClick=${() => pon(null)}>${emoji(clase)} ${clase} <span aria-hidden="true">✕</span></button>`
      : html`${lista.map((t) => html`<button type="button" key=${t} onClick=${() => elige(t)}>${emoji(t)} ${t}</button>`)}
        <div class="sumar"><input aria-label="Otro plato" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Busca o escribe otro" value=${texto} onInput=${(e) => ponTexto(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); elige(texto); } }}/><button type="button" class="boton" disabled=${!texto.trim()} onClick=${() => elige(texto)}>Poner</button></div>`}
    ${clase && !mal && html`<p class="flojo">${sola ? 'Lo hemos sacado del nombre. Si no es eso, tócalo y cámbialo.' : 'Tócalo si quieres cambiarlo.'}</p>`}
    <div role="status">${mal && html`<p class="repe" key=${mal}><i aria-hidden="true">✋</i><span><b>${yaHay(mal)}</b>${misma(mal, clase) ? 'Tienes que cambiarlo por otro.' : 'Lo dice el nombre de tu plato. Tienes que cambiarlo por otro.'}</span></p>`}</div></fieldset>`;
}
