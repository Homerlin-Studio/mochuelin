// Piezas de interfaz que usan todas las pantallas.
import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import { Mochuelin } from './mochuelin.js';

export const ir = (r) => { location.hash = '#/' + r; };
export const cx = (...a) => a.filter(Boolean).join(' ');
export const fechaLarga = (f) => new Date(f).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
export const hora = (f) => new Date(f).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
export const y = (l) => new Intl.ListFormat('es', { type: 'conjunction' }).format(l);
export const plural = (n, u, v) => `${n} ${n === 1 ? u : v}`;

/** Barra fija de arriba. Toda pantalla lleva esta o la cabecera de la jornada: en la app instalada no hay botón de atrás del navegador. */
export const Barra = ({ volver = () => ir(''), texto = 'Inicio', children }) => html`<header class="barra"><button type="button" class="atras" onClick=${volver}>← ${texto}</button>${children}</header>`;

// ── avisos ──
let ponAviso = () => {};
export const aviso = (t, mal = false) => ponAviso({ t, mal, k: Math.random() });
export function Avisos() {
  const [a, set] = useState(null); ponAviso = set;
  useEffect(() => { if (a) { const t = setTimeout(() => set(null), a.mal ? 5000 : 2600); return () => clearTimeout(t); } }, [a]);
  const r = useRef(); // como popover, para que se vea también por encima de las hojas abiertas
  useEffect(() => { const n = r.current; if (!n.showPopover) return; if (n.matches(':popover-open')) n.hidePopover(); if (a) n.showPopover(); }, [a]);
  return html`<div class="avisos" ref=${r} popover="manual" role="status">${a && html`<p key=${a.k} class=${cx('aviso', a.mal && 'mal')}>${a.t}</p>`}</div>`;
}
export const intenta = async (f) => { try { return await f(); } catch (e) { if (!e.nuestro && !e.red) console.error(e); aviso(e.message, true); return undefined; } };

// Preguntas propias: los diálogos del navegador rompen el ambiente (y a veces están bloqueados)
let ponPregunta = null;
export const pregunta = (t, si = 'Sí, adelante', escribe = null) => new Promise((ok) => ponPregunta({ t, si, escribe, ok, k: Math.random() }));
export function Preguntas() {
  const [q, set] = useState(null); const [v, setV] = useState(''); const d = useRef(); ponPregunta = (x) => { setV(''); set(x); };
  useEffect(() => { if (q && !d.current.open) d.current.showModal(); }, [q]);
  if (!q) return null;
  const fin = (r) => { d.current.close(); set(null); q.ok(r); };
  return html`<dialog class="pregunta" ref=${d} aria-label=${q.t} onCancel=${(e) => { e.preventDefault(); fin(false); }}><${Mochuelin} animo="sorpresa" clase="guia"/><p>${q.t}</p>
    ${q.escribe && html`<input aria-label=${q.escribe} placeholder=${q.escribe} maxlength="200" value=${v} onInput=${(e) => setV(e.target.value)}/>`}
    <button class="boton gordo" disabled=${q.escribe && !v.trim()} onClick=${() => fin(q.escribe ? v : true)}>${q.si}</button><button class="boton texto" onClick=${() => fin(false)}>Mejor no</button></dialog>`;
}

// ── piezas ──
export function Boton({ hacer, clase = '', children, ...r }) {
  const [esp, setEsp] = useState(false); const vivo = useRef(true); useEffect(() => () => { vivo.current = false; }, []);
  return html`<button type="button" ...${r} class=${'boton ' + clase} disabled=${esp || r.disabled} aria-busy=${esp}
    onClick=${async () => { setEsp(true); await intenta(hacer); if (vivo.current) setEsp(false); }}>${children}</button>`;
}
export function Hoja({ titulo, cerrar, children, clase = '' }) {
  const d = useRef();
  useEffect(() => { const n = d.current; n.showModal(); return () => n.open && n.close(); }, []);
  return html`<dialog ref=${d} class=${'hoja ' + clase} aria-label=${titulo} onCancel=${(e) => { e.preventDefault(); cerrar(); }} onClick=${(e) => e.target === d.current && cerrar()}>
    <header><h2>${titulo}</h2><button type="button" class="cerrar" aria-label="Cerrar" onClick=${cerrar}>✕</button></header><div class="hoja-dentro">${children}</div></dialog>`;
}
export const Interruptor = ({ si, cambia, titulo, nota }) => html`<label class="interruptor"><span><b>${titulo}</b>${nota && html`<small>${nota}</small>`}</span>
  <input type="checkbox" role="switch" checked=${si} onChange=${(e) => cambia(e.target.checked)}/><i aria-hidden="true"></i></label>`;
export const Opciones = ({ titulo, valor, cambia, lista }) => html`<fieldset class="opciones"><legend>${titulo}</legend>${lista.map(([v, t, n]) => html`
  <label class=${v === valor ? 'on' : ''}><input type="radio" name=${titulo} checked=${v === valor} onChange=${() => cambia(v)}/><b>${t}</b>${n && html`<small>${n}</small>`}</label>`)}</fieldset>`;
export const Campo = ({ titulo, nota, children }) => html`<label class="campo"><span>${titulo}${nota && html` <small>${nota}</small>`}</span>${children}</label>`;
