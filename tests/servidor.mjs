// Servidor de pruebas: sirve la web y ejecuta las funciones jg_* como el rol «anon».
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const pg = createRequire(process.env.PG_DESDE || import.meta.url)('pg');
const bd = new pg.Pool({ host: '/tmp', port: 5544, user: 'anon', database: 'postgres', max: 10 });
const raiz = path.resolve(import.meta.dirname, '..'); const tipos = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname.startsWith('/rest/v1/rpc/')) {
    const fn = u.pathname.slice(13); let b = ''; for await (const c of q) b += c; const a = JSON.parse(b || '{}'); const k = Object.keys(a);
    if (!/^jg_[a-z]+$/.test(fn) || !k.every((x) => /^[a-z]+$/.test(x))) { r.writeHead(404); return r.end('{}'); }
    try { const s = await bd.query(`select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}`)}) as v`, k.map((x) => (a[x] && typeof a[x] === 'object' ? JSON.stringify(a[x]) : a[x]))); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(s.rows[0].v)); }
    catch (e) { r.writeHead(400, { 'content-type': 'application/json' }); r.end(JSON.stringify({ code: e.code, message: e.message })); }
    return;
  }
  if (u.pathname === '/js/config.js') { r.setHeader('content-type', 'text/javascript'); return r.end(`export const CONFIG={supabaseUrl:location.origin,supabaseKey:'x',spotifyClientId:''}`); }
  const f = path.join(raiz, u.pathname === '/' ? 'index.html' : u.pathname);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.setHeader('content-type', tipos[path.extname(f)] || 'text/plain'); r.setHeader('cache-control', 'no-store'); r.end(d); });
}).listen(8090);
