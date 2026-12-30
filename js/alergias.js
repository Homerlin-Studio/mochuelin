// Alergias: se guardan en el perfil y cada jornada enseña solo las de quien las confirma en ella.
// Los textos completos («alergia a…») los monta la base de datos (supabase/010), para que avisos y pantallas digan lo mismo.
import { html, useState } from '../vendor/preact-htm.js';
import { rpc, sesion } from './api.js';
import { Boton, Hoja, Campo } from './piezas.js';
import { refresca, miCuenta } from './cuenta.js';

const ALERGENOS = [['gluten', '🌾', 'Gluten'], ['leche', '🥛', 'Leche'], ['huevo', '🥚', 'Huevo'], ['cascara', '🌰', 'Frutos secos'], ['cacahuete', '🥜', 'Cacahuetes'], ['pescado', '🐟', 'Pescado'], ['crustaceos', '🦐', 'Crustáceos'],
  ['moluscos', '🐚', 'Moluscos'], ['soja', '🫘', 'Soja'], ['sesamo', '🌱', 'Sésamo'], ['mostaza', '🌭', 'Mostaza'], ['apio', '🥬', 'Apio'], ['altramuz', '🟡', 'Altramuces'], ['sulfitos', '🍷', 'Sulfitos']];
const DIETAS = [['vegetariana', 'Vegetariana'], ['vegana', 'Vegana'], ['sin_cerdo', 'Sin cerdo'], ['sin_alcohol', 'Sin alcohol'], ['embarazo', 'Embarazo']];

/** Con código de jornada, además de guardarlo en el perfil, lo confirma en esa mesa y devuelve la mesa al día. */
export function MisAlergias({ codigo, cerrar, hecho }) {
  const ini = miCuenta()?.alergias || {}; const [d, setD] = useState({ alergenos: ini.alergenos || {}, dieta: ini.dieta || [], otras: ini.otras || '' });
  const [si, setSi] = useState(false); const puestos = ALERGENOS.filter(([k]) => d.alergenos[k]); const algo = puestos.length > 0 || d.dieta.length > 0 || !!d.otras.trim();
  const set = (x) => setD((a) => ({ ...a, ...x })); const pon = (k, v) => { const a = { ...d.alergenos }; if (v) a[k] = v; else delete a[k]; set({ alergenos: a }); };
  const guardar = async () => { const r = await rpc('jg_alergias', { sesion: sesion(), datos: d, codigo: codigo || null }); refresca().catch(() => {}); hecho?.(r); cerrar(); };
  return html`<${Hoja} titulo="¿Algo que no puedas comer?" cerrar=${cerrar} clase="alergias"><p>${codigo && Object.keys(ini).length ? 'Esto es lo que tienes en tu perfil. ¿Sigue igual?' : 'Así quien cocina lo tendrá en cuenta. Tu mesa lo verá con tu nombre.'}</p>
    <fieldset class="chips"><legend>Alergias e intolerancias</legend>${ALERGENOS.map(([k, e, t]) => html`<button type="button" key=${k} aria-pressed=${!!d.alergenos[k]} class=${d.alergenos[k] ? 'on' : ''} onClick=${() => pon(k, d.alergenos[k] ? null : 'alergia')}>${e} ${t}</button>`)}</fieldset>
    ${puestos.length > 0 && html`<ul class="grados">${puestos.map(([k, , t]) => html`<li key=${k}><b>${t}</b><span role="group" aria-label=${t}>${[['alergia', 'Alergia'], ['intolerancia', 'Intolerancia']].map(([v, n]) => html`<button type="button" aria-pressed=${d.alergenos[k] === v} class=${d.alergenos[k] === v ? 'on' : ''} onClick=${() => pon(k, v)}>${n}</button>`)}</span></li>`)}</ul>`}
    <fieldset class="chips"><legend>Otras cosas a tener en cuenta</legend>${DIETAS.map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${d.dieta.includes(k)} class=${d.dieta.includes(k) ? 'on' : ''} onClick=${() => set({ dieta: d.dieta.includes(k) ? d.dieta.filter((x) => x !== k) : [...d.dieta, k] })}>${t}</button>`)}</fieldset>
    <${Campo} titulo="¿Algo más?" nota="opcional"><input maxlength="120" placeholder="Kiwi, picante, marisco crudo…" value=${d.otras} onInput=${(e) => set({ otras: e.target.value })}/><//>
    ${algo && html`<label class="acepto"><input type="checkbox" checked=${si} onChange=${(e) => setSi(e.target.checked)}/><span>Acepto que Mochuelín guarde estos datos de salud y los muestre con mi nombre a las mesas donde los confirme, también en sus avisos. Puedo borrarlos cuando quiera en Tu cuenta.</span></label>`}
    <${Boton} clase="gordo" disabled=${algo && !si} hacer=${guardar}>${algo ? 'Guardar' : 'No tengo nada que avisar'}<//>
    <p class="flojo">Mochuelín solo pasa el aviso: no comprueba los platos ni responde de lo que se come. Si tu alergia es grave, háblalo con quien cocina. <a href="#/condiciones">Condiciones</a></p><//>`;
}
const deMesa = (j, menos) => (j.alergias || []).filter((a) => a.comensal !== menos).map((a) => ({ ...a, nombre: j.comensales.find((c) => c.id === a.comensal)?.nombre || '' }));
/** Quién no puede comer qué. «menos»: a quien no hace falta recordárselo. */
export function AlergiasMesa({ j, menos, titulo = 'Ojo en esta mesa', children }) {
  const l = deMesa(j, menos); if (!l.length && !children) return null;
  return html`<aside class="ojo">${l.length > 0 && html`<p class="rotulo"><i aria-hidden="true">⚠️</i>Alérgenos e intolerancias</p><h3>${titulo}</h3><ul>${l.map((a) => html`<li key=${a.comensal}><b>${a.nombre}:</b> ${a.texto}</li>`)}</ul>`}${children}</aside>`;
}
export const alergiasEnTexto = (j, menos) => deMesa(j, menos).map((a) => `${a.nombre}: ${a.texto}`).join('. ');
