// Servidor de pruebas: sirve la web, ejecuta las funciones jg_* con su rol y la función jg-cuenta ya compilada (FUNCION).
// Correos y notificaciones no salen: se guardan y se consultan en /_buzon.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const pg = createRequire(process.env.PG_DESDE || import.meta.url)('pg'); const puerto = +process.env.PUERTO || 8090;
const bds = Object.fromEntries(['anon', 'service_role'].map((user) => [user, new pg.Pool({ host: '/tmp', port: 5544, user, database: process.env.BD || 'moch', max: 10 })]));
const raiz = path.resolve(import.meta.dirname, '..');
const tipos = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const buzon = { correos: [], push: [] };
let atiende = null;
if (process.env.FUNCION) {
  const env = { SUPABASE_URL: `http://localhost:${puerto}`, SUPABASE_SERVICE_ROLE_KEY: 'servicio', MOCHUELIN_RESEND_KEY: 'x', MOCHUELIN_GOOGLE_ID: process.env.GOOGLE_ID || '' };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { atiende = f; } };
  const real = fetch;
  globalThis.fetch = async (u, o = {}) => {
    u = String(u);
    if (u.startsWith('https://api.resend.com')) { buzon.correos.push(JSON.parse(o.body)); return Response.json({ id: 1 }); }
    if (u === 'https://www.googleapis.com/oauth2/v3/certs') return Response.json(JSON.parse(fs.readFileSync(process.env.CERTS, 'utf8')));
    if (u.startsWith('https://fcm.googleapis.com/')) { buzon.push.push({ u, h: o.headers, b: Buffer.from(o.body).toString('base64') }); return new Response(null, { status: u.endsWith('/muerto') ? 410 : 201 }); }
    if (!u.startsWith('http://localhost')) throw new Error('sin salida: ' + u);
    return real(u, o);
  };
  await import(process.env.FUNCION);
}
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'); let b = ''; for await (const c of q) b += c;
  if (u.pathname === '/_buzon') return r.end(JSON.stringify(buzon));
  if (u.pathname === '/functions/v1/jg-cuenta' && atiende) {
    const s = await atiende(new Request('http://x/', { method: q.method, headers: q.headers, ...(b && { body: b }) }));
    r.writeHead(s.status, Object.fromEntries(s.headers)); return r.end(await s.text());
  }
  if (u.pathname.startsWith('/rest/v1/rpc/')) {
    const fn = u.pathname.slice(13); const a = JSON.parse(b || '{}'); const k = Object.keys(a);
    if (!/^jg_[a-z_]+$/.test(fn) || !k.every((x) => /^[a-z0-9]+$/.test(x))) { r.writeHead(404); return r.end('{}'); }
    const bd = bds[q.headers.apikey === 'servicio' ? 'service_role' : 'anon'];
    const valor = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? JSON.stringify(x) : x);
    try { const s = await bd.query(`select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}`)}) as v`, k.map((x) => valor(a[x]))); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(s.rows[0].v)); }
    catch (e) { r.writeHead(400, { 'content-type': 'application/json' }); r.end(JSON.stringify({ code: e.code, message: e.message })); }
    return;
  }
  if (u.pathname === '/js/config.js') { r.setHeader('content-type', 'text/javascript'); return r.end(`export const CONFIG={supabaseUrl:location.origin,supabaseKey:'x'}`); }
  const f = path.join(raiz, u.pathname === '/' ? 'index.html' : u.pathname);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.setHeader('content-type', tipos[path.extname(f)] || 'text/plain'); r.setHeader('cache-control', 'no-store'); r.end(d); });
}).listen(puerto);
