// Los botones que nombra la guía tienen que existir con ese mismo texto en la aplicación.
import fs from 'node:fs';
const g = fs.readFileSync('js/guia.js', 'utf8').split('const PASOS')[1].split('const FASES')[0]; const app = ['app', 'pantallas-cuenta', 'alergias'].map((f) => fs.readFileSync(`js/${f}.js`, 'utf8')).join('\n');
const nombres = [...new Set([...g.matchAll(/«([^»]+)»/g)].map((m) => m[1]))]; const faltan = nombres.filter((n) => !new RegExp(`[>'"\`](?:🔔 )?${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[<'"\`]`).test(app));
if (faltan.length) { console.error('No están en la aplicación:', faltan); process.exit(1); } console.log(`✓ guía: los ${nombres.length} botones que nombra existen`);
