// «¿Qué plato es?»: se elige uno solo y, si ya está cogido en la jornada, no se puede repetir.
import { html } from '../vendor/preact-htm.js';
import { aviso } from './piezas.js';
import { CLASES, PRIMERAS, clave, conocida, claseDe, misma, emoji } from './clases.js';

const esta = (lista, t) => lista.some((x) => misma(x, t));
/** Qué impide guardar el plato, o null. «antes»: el plato tal como estaba; lo que ya llevaba se respeta. Igual que en la base de datos. */
export function choque(cogidas, { clase, titulo }, antes) {
  if (clase && !misma(clase, antes?.clase) && esta(cogidas, clase)) return { t: clase };
  const s = conocida(titulo); if (s && !misma(s, clase) && s !== conocida(antes?.titulo) && esta(cogidas, s)) return { t: s, titulo: true };
  return null;
}
export const cogido = (t) => `«${t}» ya está cogido en esta jornada.`;
/** «clase»: la elegida o reconocida. «texto»: lo que se está escribiendo; lo guarda quien usa el campo, para no perderlo si no se toca «Poner». */
export function ElegirClase({ tipo, titulo, clase, sola, antes, pon, texto, ponTexto, cogidas }) {
  const libre = (t) => misma(t, antes?.clase) || !esta(cogidas, t); const k = clave(texto).trim();
  const elige = (t) => { const c = claseDe(t); if (!c) return; if (!libre(c)) return aviso(`${cogido(c)} Elige otro plato.`, true); pon(c); ponTexto(''); };
  const mal = choque(cogidas, { clase, titulo }, antes);
  const lista = k ? CLASES.filter((c) => [c.t, ...c.otras].some((p) => clave(p).includes(' ' + k))).map((c) => c.t).slice(0, 12) : PRIMERAS[tipo];
  const resto = cogidas.filter((t) => !esta(lista, t) && (!k || clave(t).includes(' ' + k)));
  return html`<fieldset class="chips clase-campo"><legend>¿Qué plato es? <small>${clase ? (sola ? 'Mochuelín cree que es esto' : '') : 'elige uno'}</small></legend>
    ${clase ? html`<button type="button" class="on" aria-label=${`${clase}. Cambiar`} onClick=${() => pon(null)}>${emoji(clase)} ${clase} <span aria-hidden="true">✕</span></button>`
      : html`${[...lista, ...resto].map((t) => (libre(t) ? html`<button type="button" key=${t} onClick=${() => elige(t)}>${emoji(t)} ${t}</button>`
          : html`<button type="button" key=${t} class="cogida" aria-disabled="true" aria-label=${`${t}, ya cogido`} onClick=${() => elige(t)}>${emoji(t)} <s>${t}</s></button>`))}
        <div class="sumar"><input aria-label="Otro plato" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Busca o escribe otro" value=${texto} onInput=${(e) => ponTexto(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); elige(texto); } }}/><button type="button" class="boton" disabled=${!texto.trim()} onClick=${() => elige(texto)}>Poner</button></div>
        <p class="flojo">${cogidas.length ? 'Los tachados ya están cogidos. No se puede repetir plato.' : 'No se puede repetir plato: el primero que lo apunta se lo queda.'}</p>`}
    <div role="status">${mal && html`<p class="repe" key=${mal.t}><i aria-hidden="true">✋</i><span><b>${cogido(mal.t)}</b>${mal.titulo ? 'Lo dice el nombre de tu plato. Tienes que llevar otra cosa.' : 'Tienes que llevar otra cosa.'}</span></p>`}</div></fieldset>`;
}
