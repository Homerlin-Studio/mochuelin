// Cuentas y notificaciones de Mochuelín.
// Secretos en Supabase: MOCHUELIN_RESEND_KEY (correo) y MOCHUELIN_GOOGLE_ID (identificador público de Google).
// Las claves de las notificaciones se crean solas la primera vez y se quedan en la base de datos.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const env = (k: string) => Deno.env.get(k) ?? "";
const responde = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

// deno-lint-ignore no-explicit-any
async function bd(fn: string, args: Record<string, unknown> = {}): Promise<any> {
  const k = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: k, Authorization: `Bearer ${k}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${fn} ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

// ── bytes ──
type Bytes = Uint8Array<ArrayBuffer>;
const a64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const de64 = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const utf = (s: string): Bytes => new TextEncoder().encode(s) as Bytes;
const une = (...p: Uint8Array[]): Bytes => {
  const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0;
  for (const x of p) { r.set(x, i); i += x.length; }
  return r;
};

// ── notificaciones (RFC 8291 y 8292) ──
const EC = { name: "ECDSA", namedCurve: "P-256" };
let vapid: Promise<{ publica: string; firma: CryptoKey }> | null = null;
const claves = () => vapid ??= (async () => {
  let v = await bd("jg_srv_ajuste", { nombre: "vapid" });
  if (!v) {
    const par = await crypto.subtle.generateKey(EC, true, ["sign", "verify"]) as CryptoKeyPair;
    v = await bd("jg_srv_ajuste", { nombre: "vapid", inicial: JSON.stringify({
      publica: a64(await crypto.subtle.exportKey("raw", par.publicKey)), privada: await crypto.subtle.exportKey("jwk", par.privateKey) }) });
  }
  const { publica, privada } = JSON.parse(v);
  return { publica, firma: await crypto.subtle.importKey("jwk", privada, EC, false, ["sign"]) };
})().catch((e) => { vapid = null; throw e; });

type Movil = { endpoint: string; p256dh: string; auth: string };
async function cifra(m: Movil, texto: string) {
  const DH = { name: "ECDH", namedCurve: "P-256" };
  const suya = de64(m.p256dh);
  const par = await crypto.subtle.generateKey(DH, true, ["deriveBits"]) as CryptoKeyPair;
  const mia = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const comun = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", suya, DH, false, []) }, par.privateKey, 256);
  const hkdf = async (ikm: BufferSource, salt: Bytes, info: Bytes, n: number) =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
  const ikm = await hkdf(comun, de64(m.auth), une(utf("WebPush: info\0"), suya, mia), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const clave = await crypto.subtle.importKey("raw", await hkdf(ikm, sal, utf("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const iv = await hkdf(ikm, sal, utf("Content-Encoding: nonce\0"), 12);
  const dato = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, clave, une(utf(texto), new Uint8Array([2])));
  return une(sal, new Uint8Array([0, 0, 16, 0, 65]), mia, new Uint8Array(dato));
}
async function manda(m: Movil, mensaje: unknown): Promise<"ok" | "baja" | "fallo"> {
  try {
    const { publica, firma } = await claves();
    const jwt = `${a64(utf('{"typ":"JWT","alg":"ES256"}'))}.${a64(utf(JSON.stringify({
      aud: new URL(m.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://mochuelin.es" })))}`;
    const f = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, firma, utf(jwt));
    const r = await fetch(m.endpoint, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000),
      headers: { Authorization: `vapid t=${jwt}.${a64(f)}, k=${publica}`, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "14400", Urgency: "high" },
      body: await cifra(m, JSON.stringify(mensaje)),
    });
    await r.body?.cancel();
    if (r.status === 404 || r.status === 410) return "baja";
    if (!r.ok) console.error("push", new URL(m.endpoint).host, r.status);
    return r.ok ? "ok" : "fallo";
  } catch (e) { console.error("push", (e as Error).message); return "fallo"; }
}
async function reparte(envios: { m: Movil; mensaje: unknown }[]) {
  let ok = 0; const bajas: string[] = []; const cola = [...envios];
  await Promise.all(Array.from({ length: 20 }, async () => {
    for (let x = cola.pop(); x; x = cola.pop()) {
      const r = await manda(x.m, x.mensaje);
      if (r === "ok") ok++; else if (r === "baja") bajas.push(x.m.endpoint);
    }
  }));
  if (bajas.length) await bd("jg_srv_baja", { endpoints: bajas });
  return { enviados: ok, total: envios.length };
}

// ── correo ──
async function correo(a: string, codigo: string, alta: boolean) {
  const para = alta ? "Escríbelo en Mochuelín para confirmar tu correo:" : "Escríbelo en Mochuelín para poner una contraseña nueva:";
  const r = await fetch(env("RESEND_API_URL") || "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("MOCHUELIN_RESEND_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env("MOCHUELIN_FROM") || "Mochuelín <hola@mochuelin.es>", to: [a], subject: alta ? `${codigo} confirma tu cuenta de Mochuelín` : `${codigo} para cambiar tu contraseña de Mochuelín`,
      text: `${para} ${codigo}\n\nCaduca en 30 minutos. Si no lo has pedido tú, ignora este correo.`,
      html: `<!doctype html><html lang="es"><body style="margin:0;background:#FFB9CC;font-family:Arial,Helvetica,sans-serif;color:#2A1533"><table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 14px"><tr><td align="center"><table width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#fff;border-radius:22px;padding:30px;text-align:center"><tr><td>
<div style="font-size:30px;font-weight:900;color:#E63B24">Mochuelín</div><p style="font-size:17px;margin:18px 0 6px">${para}</p>
<p style="font-size:40px;font-weight:900;letter-spacing:8px;margin:0 0 14px">${codigo}</p><p style="font-size:14px;color:#6A5170;margin:0">Caduca en 30 minutos. Si no lo has pedido tú, ignora este correo.</p></td></tr></table></td></tr></table></body></html>`,
    }),
  });
  if (!r.ok) console.error("resend", r.status, (await r.text()).slice(0, 200));
  return r.ok ? null : r.status === 429 ? "cupo" : "correo";
}

// ── Google ──
// El identificador de cliente es público (viaja en la dirección al entrar). MOCHUELIN_GOOGLE_ID lo cambia sin tocar el código.
const googleId = () => env("MOCHUELIN_GOOGLE_ID") || "154280041591-0s0lf4033vdfl4fceua6kufc82fol7pp.apps.googleusercontent.com";
// deno-lint-ignore no-explicit-any
let certs: { hasta: number; keys: any[] } = { hasta: 0, keys: [] };
async function deGoogle(token: string, nonce: string) {
  const [c, p, f] = token.split(".");
  const cab = JSON.parse(new TextDecoder().decode(de64(c)));
  if (cab.alg !== "RS256") return null;
  // deno-lint-ignore no-explicit-any
  let k = Date.now() < certs.hasta && certs.keys.find((x: any) => x.kid === cab.kid);
  if (!k) {
    certs = { hasta: Date.now() + 3600e3, keys: (await (await fetch("https://www.googleapis.com/oauth2/v3/certs")).json()).keys };
    k = certs.keys.find((x) => x.kid === cab.kid);
  }
  if (!k) return null;
  const RS = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  if (!await crypto.subtle.verify(RS, await crypto.subtle.importKey("jwk", k, RS, false, ["verify"]), de64(f), utf(`${c}.${p}`))) return null;
  const d = JSON.parse(new TextDecoder().decode(de64(p)));
  const s = Date.now() / 1000;
  const vale = ["https://accounts.google.com", "accounts.google.com"].includes(d.iss) && d.aud === googleId() &&
    d.exp > s - 30 && d.iat < s + 60 && d.email_verified === true && !!nonce && d.nonce === nonce;
  return vale ? d : null;
}

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const cadena = (x: unknown, n: number) => (typeof x === "string" ? x.trim().slice(0, n) : "");

// Lo mínimo: ocho caracteres y que no sea de las que se prueban primero. Lo mismo se explica en js/cuenta.js.
const OBVIAS = /^(.)\1+$|^(0?1234567890?|12345678|123456789|87654321|987654321|contrase(ñ|n)a\d*|password\d*|qwerty(uiop)?\d*|mochuel(o|in|ín)\d*|abcdefgh\w*|11223344|iloveyou|tequiero\d*)$/i;
async function resume(clave: unknown, reglas = true) {
  if (typeof clave !== "string" || !clave || clave.length > 200) return null;
  if (reglas && ([...clave].length < 8 || OBVIAS.test(clave))) return null;
  return a64(await crypto.subtle.digest("SHA-256", utf("mochuelin:" + clave.normalize("NFC"))));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return responde({ error: "metodo" }, 405);
  // deno-lint-ignore no-explicit-any
  let b: any;
  try { b = await req.json(); } catch { return responde({ error: "peticion" }, 400); }
  const email = cadena(b?.email, 201).toLowerCase();
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "desconocida";
  const pide = (d: { error?: string }) => (d.error ? responde(d, 400) : null);
  try {
    switch (b?.accion) {
      case "config":
        return responde({ google: googleId(), correo: !!env("MOCHUELIN_RESEND_KEY"), vapid: (await claves()).publica });
      case "alta":
      case "olvido": {
        if (!EMAIL.test(email) || email.length > 200) return responde({ error: "email" }, 400);
        if (!env("MOCHUELIN_RESEND_KEY")) return responde({ error: "sin_correo" }, 503);
        const alta = b.accion === "alta", clave = alta ? await resume(b.clave) : null;
        if (alta && !clave) return responde({ error: "clave" }, 400);
        const d = await bd("jg_srv_codigo", { correo: email, ip, tipo: alta ? "alta" : "clave", clave, nombre: cadena(b.nombre, 30) || null });
        const mal = pide(d); if (mal) return mal;
        const error = await correo(email, d.codigo, alta);
        return error ? responde({ error }, 502) : responde({ ok: true });
      }
      case "confirmar": {
        const d = await bd("jg_srv_confirmar", { correo: email, codigo: cadena(b.codigo, 6), clave: await resume(b.clave) });
        return pide(d) ?? responde(d);
      }
      case "entrar": {
        const clave = await resume(b.clave, false);
        const d = clave ? await bd("jg_srv_clave", { correo: email, clave, ip }) : { error: "mal" };
        return pide(d) ?? responde(d);
      }
      case "google": {
        const g = googleId() && await deGoogle(cadena(b.token, 4000), cadena(b.nonce, 100)).catch(() => null);
        if (!g) return responde({ error: "google" }, 400);
        const d = await bd("jg_srv_google", { correo: String(g.email).toLowerCase(), nombre: cadena(g.given_name || g.name, 30) || null });
        return pide(d) ?? responde(d);
      }
      case "prueba": {
        const l: Movil[] = await bd("jg_srv_mis_moviles", { sesion: cadena(b.sesion, 100) });
        return responde(await reparte(l.map((m) => ({ m, mensaje: { titulo: "¡Uh, uh! Avisos activados", texto: "Te avisaré antes de cada jornada.", ruta: "" } }))));
      }
      case "mensaje": {
        const titulo = cadena(b.titulo, 61), texto = cadena(b.texto, 181);
        const d = await bd("jg_srv_mensaje", { sesion: cadena(b.sesion, 100), titulo, texto, destino: cadena(b.destino, 20), id: b.id ?? null });
        return pide(d) ?? responde(await reparte(d.moviles.map((m: Movil) => ({ m, mensaje: { titulo, texto, ruta: "" } }))));
      }
      case "cola":
      case "recordatorios": {
        const cron = await bd("jg_srv_ajuste", { nombre: "cron" });
        if (!cron || req.headers.get("x-cron") !== cron) return responde({ error: "permiso" }, 403);
        const l = await bd("jg_srv_cola");
        if (b.accion === "recordatorios") l.push(...await bd("jg_srv_recordatorios"));
        // deno-lint-ignore no-explicit-any
        return responde(await reparte(l.flatMap(({ moviles, ...mensaje }: any) => moviles.map((m: Movil) => ({ m, mensaje })))));
      }
      default: return responde({ error: "accion" }, 400);
    }
  } catch (e) { console.error((e as Error).message); return responde({ error: "servidor" }, 500); }
});
