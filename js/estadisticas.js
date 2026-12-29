// Estadísticas para la administración (supabase/012). Todo son recuentos: ni alergias, ni direcciones, ni mensajes.
import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { rpc, sesion } from './api.js';
import { Barra, Boton, Campo, ir, plural } from './piezas.js';
import { CATEGORIAS } from './orden.js';
import { entregar } from './resumen.js';

const num = (n, d = 0) => (n === null || n === undefined ? '–' : Number(n).toLocaleString('es-ES', { maximumFractionDigits: d, useGrouping: 'always' }));
const pct = (a, b) => (b ? num((100 * a) / b) + ' %' : '–');
const euros = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' }) + ' €';
const dias = (n) => (n === null || n === undefined ? '–' : n < 1 ? 'menos de 1 día' : plural(Math.round(n), 'día', 'días'));
const mesDe = (f, largo) => new Date(f + 'T12:00').toLocaleDateString('es-ES', largo ? { month: 'long', year: 'numeric' } : { month: 'short', year: '2-digit' });
const tramoDe = (f, paso) => (paso === 'month' ? mesDe(f, true) : 'semana del ' + new Date(f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }));

const Cifra = ({ n, t, nota }) => html`<li><b>${n}</b><span>${t}</span>${nota && html`<small>${nota}</small>`}</li>`;
const Cifras = ({ children }) => html`<ul class="cifras-uso">${children}</ul>`;
const Tarjeta = ({ titulo, nota, children }) => html`<section class="uso"><h2>${titulo}</h2>${nota && html`<p class="flojo">${nota}</p>`}${children}</section>`;
/** Barras horizontales: el valor va escrito en cada una */
function Barras({ titulo, lista, total }) {
  const max = Math.max(1, ...lista.map((x) => x[1]));
  return html`<div class="grafico"><h3>${titulo}</h3><ul class="barras-uso">${lista.map(([t, n]) => html`<li key=${t}><span>${t}</span><i aria-hidden="true"><u style=${`width:${(100 * n) / max}%`}></u></i><b>${num(n)}${total ? html` <small>${pct(n, total)}</small>` : ''}</b></li>`)}</ul></div>`;
}
/** Columnas en el tiempo: se tocan para leer cada una, y debajo está la tabla */
function Columnas({ titulo, lista }) {
  const max = Math.max(1, ...lista.map((x) => x[1])); const [i, setI] = useState(lista.length - 1); const x = lista[Math.min(i, lista.length - 1)];
  return html`<div class="grafico"><h3>${titulo}</h3><p class="lee" aria-live="polite"><b>${num(x[1])}</b> ${x[0]}</p>
    <div class="columnas-uso">${lista.map(([t, n], k) => html`<button type="button" key=${t} class=${k === i ? 'on' : ''} aria-label=${`${t}: ${n}`} onClick=${() => setI(k)} onMouseEnter=${() => setI(k)}><u style=${`height:${n ? Math.max(3, (100 * n) / max) : 0}%`}></u></button>`)}</div>
    <div class="pies"><span>${lista[0][0]}</span><span>${lista.length > 1 ? lista.at(-1)[0] : ''}</span></div>
    <details><summary>Ver la tabla</summary><table><tbody>${lista.map(([t, n]) => html`<tr key=${t}><th>${t}</th><td>${num(n)}</td></tr>`)}</tbody></table></details></div>`;
}
/** Cuentas de la lechera, con números que pone la administración */
function Simulador({ e }) {
  const alMes = e.dias ? (e.mesa.celebradas / e.dias) * 30 : e.desde ? (e.mesa.celebradas / Math.max(30, (Date.now() - new Date(e.desde)) / 864e5)) * 30 : 0;
  const [d, setD] = useState({ jornadas: Math.round(alMes), precio: 4, compran: 5, anfitriones: e.anfitriones.repiten, pase: 18, pagan: 5 }); const pon = (k) => (x) => setD((a) => ({ ...a, [k]: Math.max(0, Number(x.target.value) || 0) }));
  const campo = (k, t) => html`<${Campo} titulo=${t}><input type="number" inputmode="decimal" min="0" step="any" value=${d[k]} onInput=${pon(k)}/><//>`;
  const rec = d.jornadas * 12 * (d.compran / 100) * d.precio, pase = d.anfitriones * (d.pagan / 100) * d.pase;
  return html`<${Tarjeta} titulo="Simulador de ingresos" nota="Parte de tu uso real y cambia lo que quieras. Los precios y porcentajes de partida son suposiciones, no datos.">
    <h3>Recuerdo prémium</h3><div class="simula">${campo('jornadas', 'Jornadas al mes')}${campo('precio', 'Precio en €')}${campo('compran', '% que lo compra')}</div>
    <h3>Pase anual de anfitrión</h3><div class="simula">${campo('anfitriones', 'Anfitriones que repiten')}${campo('pase', 'Precio al año en €')}${campo('pagan', '% que lo paga')}</div>
    <${Cifras}><${Cifra} n=${euros(rec)} t="al año en recuerdos"/><${Cifra} n=${euros(pase)} t="al año en pases"/><${Cifra} n=${euros(rec + pase)} t="al año en total"/><//><p class="flojo">Antes de impuestos y comisiones de pago.</p><//>`;
}

const EMBUDO = [['montadas', 'Jornadas montadas'], ['con_invitados', 'Con algún invitado'], ['empezadas', 'Celebradas'], ['terminadas', 'Terminadas'], ['recuerdo', 'Alguien abre el recuerdo'], ['descarga', 'Alguien lo descarga']];
const USOS = [['recuerdo', 'Recuerdo abierto'], ['resumen', 'Resumen animado visto'], ['video', 'Vídeo descargado'], ['menu_pdf', 'Menú recuerdo en PDF'], ['menu_imagen', 'Menú recuerdo en imagen'], ['banda_sonora', 'Lista de canciones escuchada'], ['presume', 'Podio compartido'], ['carta_pdf', 'Carta en PDF'], ['carta_imagen', 'Carta en imagen'], ['invita', 'Invitación compartida']];
const SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const TAMANO = ['1 o 2 personas', '3 o 4', '5 o 6', '7 u 8', '9 o más'];
const tipoDe = (k) => { const [t, c] = k.split(':'); const x = (CATEGORIAS[t] || []).find(([id]) => id === c)?.[2] || c; return t === 'postre' ? `${x} (postre)` : x; };

function aCsv(e) {
  const f = [['Apartado', 'Dato', 'Valor']]; const pon = (a, o) => Object.entries(o).forEach(([k, v]) => { if (v === null || typeof v !== 'object') f.push([a, k, v]); });
  pon('Crecimiento', e.crece); pon('Anfitriones', e.anfitriones); e.anfitriones.reparto.forEach((n, i) => f.push(['Anfitriones', `con ${i + 1}${i === 3 ? ' o más' : ''} celebradas`, n])); pon('Invitados', e.invitados); pon('Embudo', e.embudo); pon('Recuerdos', e.recuerdos);
  USOS.forEach(([k, t]) => { const u = e.recuerdos.usos[k]; f.push(['Uso', t + ' (veces)', u?.veces || 0], ['Uso', t + ' (personas)', u?.personas || 0]); });
  pon('Mesas', e.mesa); e.mesa.tamano.forEach((n, i) => f.push(['Tamaño de mesa', TAMANO[i], n])); e.semana.forEach((n, i) => f.push(['Día de la cena', SEMANA[i], n])); e.meses.forEach((n, i) => f.push(['Mes de la cena', MESES[i], n])); e.tipos.forEach((x) => f.push(['Platos', tipoDe(x.k), x.n])); pon('Aparatos', e.aparatos);
  e.serie.forEach((s) => ['altas', 'activos', 'celebradas', 'recuerdos'].forEach((k) => f.push(['Evolución: ' + k, s.ini, s[k]])));
  e.vuelta.forEach((v) => { f.push(['Vuelven: altas', v.mes, v.altas]); v.vuelven.forEach((n, i) => f.push([`Vuelven al mes ${i + 1}`, v.mes, n])); });
  return new Blob(['\ufeff' + f.map((l) => l.map((x) => { const t = typeof x === 'number' ? String(x).replace('.', ',') : x ?? ''; return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(';')).join('\r\n')], { type: 'text/csv' });
}

export function Estadisticas() {
  const [d, setD] = useState(90); const [e, setE] = useState(null); const [mal, setMal] = useState('');
  useEffect(() => { let v = true; rpc('jg_estadisticas', { sesion: sesion(), dias: d }).then((r) => { if (v) { setE(r); setMal(''); } }).catch((x) => v && setMal(x.nuestro ? x.message : 'No puedo cargar las estadísticas. Comprueba la conexión y que el script esté instalado.')); return () => { v = false; }; }, [d]);
  const filtro = html`<div class="formatos periodo" role="group" aria-label="Periodo">${[[30, '30 días'], [90, '90 días'], [365, '1 año'], [0, 'Todo']].map(([v, t]) => html`<button type="button" aria-pressed=${d === v} class=${d === v ? 'on' : ''} onClick=${() => setD(v)}>${t}</button>`)}</div>`;
  const marco = (x) => html`<${Barra} volver=${() => ir('admin')} texto="Administración"/><main class="mi-perfil estadisticas"><h1>Estadísticas</h1>${filtro}${x}</main>`;
  if (mal) return marco(html`<p>${mal}</p>`); if (!e) return marco(html`<p class="flojo">Contando…</p>`);
  const { crece: c, anfitriones: a, invitados: i, embudo: b, recuerdos: r, mesa: m, aparatos: ap } = e; const serie = (k) => e.serie.map((s) => [tramoDe(s.ini, e.paso), s[k]]); const conAparato = ap.iphone + ap.android + ap.ordenador;
  return marco(html`${e.dias !== d && html`<p class="flojo">Actualizando…</p>`}
    ${(a.total < 30 || i.total < 30) && html`<p class="aviso-uso">Todavía hay pocos usuarios. Con menos de 30 casos, un porcentaje es solo una pista.</p>`}
    <${Tarjeta} titulo="Las dos claves" nota="Desde el principio. Son las que mejor dicen si hay negocio.">
      <div class="claves"><div><b>${pct(a.repiten, a.celebran)}</b><span>de los anfitriones repite</span><small>${num(a.repiten)} de ${num(a.celebran)} que han celebrado</small></div>
      <div><b>${pct(i.organizan, i.total)}</b><span>de los invitados monta la suya</span><small>${num(i.organizan)} de ${num(i.total)}</small></div></div><//>
    <${Tarjeta} titulo="Crecimiento"><${Cifras}><${Cifra} n=${num(c.altas)} t="usuarios nuevos" nota=${c.altas_antes === null ? null : `antes, ${num(c.altas_antes)}`}/><${Cifra} n=${pct(c.por_invitacion, c.altas)} t="llegan por una invitación"/><${Cifra} n=${num(c.usuarios)} t="usuarios en total"/>
      <${Cifra} n=${num(c.hoy)} t="entran hoy"/><${Cifra} n=${num(c.semana)} t="en 7 días"/><${Cifra} n=${num(c.mes)} t="en 30 días"/><${Cifra} n=${pct(c.con_avisos, c.usuarios)} t="con avisos activados"/><${Cifra} n=${num(c.sin_estrenar)} t="sin ninguna jornada"/><${Cifra} n=${conAparato ? pct(ap.instalada, conAparato) : '–'} t="con la app instalada"/><//>
      <${Columnas} key=${'a' + e.dias} titulo="Usuarios nuevos" lista=${serie('altas')}/><${Columnas} key=${'b' + e.dias} titulo="Usuarios que entran" lista=${serie('activos')}/><//>
    <${Tarjeta} titulo="Anfitriones" nota="Desde el principio."><${Cifras}><${Cifra} n=${num(a.total)} t="han montado alguna"/><${Cifra} n=${dias(a.dias_entre)} t="entre la 1.ª y la 2.ª jornada"/><${Cifra} n=${num(a.dormidos)} t="sin montar otra en 90 días"/><//>
      <${Barras} titulo="Jornadas celebradas por anfitrión" total=${a.celebran} lista=${['1 jornada', '2 jornadas', '3 jornadas', '4 o más'].map((t, k) => [t, a.reparto[k]])}/>
      ${e.mejores.length > 0 && html`<h3>Quienes más organizan</h3><div class="tabla-uso"><table><thead><tr><th>Anfitrión</th><th>Celebradas</th><th>Invitados</th><th>Usuarios que trajo</th></tr></thead><tbody>${e.mejores.map((x, k) => html`<tr key=${k}><th>${x.nombre}</th><td>${num(x.celebradas)}</td><td>${num(x.sentados)}</td><td>${num(x.traidos)}</td></tr>`)}</tbody></table></div>`}<//>
    <${Tarjeta} titulo="Invitados"><${Cifras}><${Cifra} n=${num(i.traidos)} t="usuarios ganados por invitación"/><${Cifra} n=${dias(i.dias)} t="hasta montar la suya"/><${Cifra} n=${num(i.repiten)} t="han ido a 2 jornadas o más"/><${Cifra} n=${pct(i.bajas, i.entradas)} t="causa baja" nota="en este periodo"/><//><//>
    <${Tarjeta} titulo="De montar a recordar" nota="Hasta dónde llegan las jornadas montadas en este periodo."><${Barras} titulo="Jornadas en cada paso" total=${b.montadas} lista=${EMBUDO.map(([k, t]) => [t, b[k]])}/><p class="flojo">${plural(b.borradas, 'jornada borrada', 'jornadas borradas')} sin llegar a celebrarse.</p><//>
    <${Tarjeta} titulo="Recuerdos" nota="Sirve para saber si un recuerdo prémium interesaría."><${Cifras}><${Cifra} n=${pct(r.abren, r.asistentes)} t="de los asistentes lo abre"/><${Cifra} n=${pct(r.bajan, r.asistentes)} t="se lo descarga"/><${Cifra} n=${num(r.vuelven)} t="vuelven pasada una semana"/><//>
      <${Barras} titulo="Veces que se usa cada cosa" lista=${USOS.map(([k, t]) => [t, r.usos[k]?.veces || 0])}/><${Columnas} key=${'c' + e.dias} titulo="Recuerdos abiertos" lista=${serie('recuerdos')}/><//>
    <${Tarjeta} titulo="Cómo son las cenas" nota="Jornadas celebradas en este periodo."><${Cifras}><${Cifra} n=${num(m.celebradas)} t="celebradas"/><${Cifra} n=${num(m.personas, 1)} t="personas por mesa"/><${Cifra} n=${num(m.platos, 1)} t="platos por mesa"/><${Cifra} n=${m.canciones === null ? '–' : pct(m.canciones, 1)} t="de platos con canción"/><${Cifra} n=${m.fotos === null ? '–' : pct(m.fotos, 1)} t="de platos con foto"/><${Cifra} n=${dias(m.antelacion)} t="de antelación"/><//>
      <${Columnas} key=${'d' + e.dias} titulo="Jornadas celebradas" lista=${serie('celebradas')}/><${Barras} titulo="Tamaño de la mesa" lista=${TAMANO.map((t, k) => [t, m.tamano[k]])}/>${e.tipos.length > 0 && html`<${Barras} titulo="Lo que más se cocina" lista=${e.tipos.map((x) => [tipoDe(x.k), x.n])}/>`}
      <${Barras} titulo="Día elegido para cenar" lista=${SEMANA.map((t, k) => [t, e.semana[k]])}/><${Barras} titulo="Mes elegido para cenar" lista=${MESES.map((t, k) => [t, e.meses[k]])}/><//>
    <${Tarjeta} titulo="¿Vuelven?" nota="De quienes se registran cada mes, cuántos entran en los meses siguientes."><div class="tabla-uso"><table><thead><tr><th>Se registran en</th><th>Altas</th><th>1 mes después</th><th>2 meses</th><th>3 meses</th></tr></thead><tbody>${e.vuelta.map((v) => html`<tr key=${v.mes}><th>${mesDe(v.mes)}</th><td>${num(v.altas)}</td>${[0, 1, 2].map((k) => html`<td>${v.vuelven[k] === null ? '–' : pct(v.vuelven[k], v.altas)}</td>`)}</tr>`)}</tbody></table></div>
      ${conAparato > 0 && html`<${Barras} titulo="Desde dónde entran" total=${conAparato} lista=${[['iPhone o iPad', ap.iphone], ['Android', ap.android], ['Ordenador', ap.ordenador]]}/>`}<//>
    <${Simulador} key=${'s' + e.dias} e=${e}/>
    <${Boton} clase="claro" hacer=${async () => entregar(aCsv(e), `mochuelin-estadisticas-${new Date().toISOString().slice(0, 10)}.csv`)}>Descargar los datos en Excel (CSV)<//>
    <p class="flojo">Las alergias, las direcciones y los mensajes no se usan en ninguna estadística.</p>`);
}
