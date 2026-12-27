// Buscador de canciones de Mochuelín. Guarda la clave de YouTube fuera de la web
// y solo atiende a quien ya está sentado en una jornada.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responde = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const cache = new Map<string, unknown>();
const usos = new Map<string, number[]>();
const texto = (t: string) =>
  t.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
// deno-lint-ignore no-explicit-any
const ficha = (id: string, s: any) => ({ yt: id, titulo: texto(s.title), canal: texto(s.channelTitle), portada: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` });

async function sentado(codigo: string, token: string, apikey: string) {
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/jg_ver`, {
    method: "POST",
    headers: { apikey, "Content-Type": "application/json" },
    body: JSON.stringify({ codigo, token }),
  });
  if (!r.ok) return false;
  const d = await r.json();
  return !!d && !d.invitacion;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return responde({ error: "metodo" }, 405);
  const clave = Deno.env.get("YOUTUBE_KEY");
  if (!clave) return responde({ error: "sin_clave" }, 503);
  let b: { codigo?: unknown; token?: unknown; q?: unknown; id?: unknown };
  try { b = await req.json(); } catch { return responde({ error: "peticion" }, 400); }
  const { codigo, token } = b;
  if (typeof codigo !== "string" || typeof token !== "string" || codigo.length > 20 || token.length > 80) return responde({ error: "peticion" }, 400);
  if (!await sentado(codigo, token, req.headers.get("apikey") ?? "")) return responde({ error: "invitado" }, 403);

  // freno por comensal: 20 búsquedas cada hora
  const ahora = Date.now();
  const u = (usos.get(token) ?? []).filter((t) => ahora - t < 3600e3);
  if (u.length >= 20) return responde({ error: "despacio" }, 429);

  let url: URL;
  const id = typeof b.id === "string" && /^[\w-]{11}$/.test(b.id) ? b.id : null;
  const q = typeof b.q === "string" ? b.q.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 100) : "";
  if (id) {
    url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.search = new URLSearchParams({ part: "snippet,status", id, key: clave }).toString();
  } else if (q.length >= 2) {
    url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.search = new URLSearchParams({
      part: "snippet", type: "video", videoEmbeddable: "true", videoSyndicated: "true", videoCategoryId: "10",
      regionCode: "ES", relevanceLanguage: "es", safeSearch: "moderate", maxResults: "8", q, key: clave,
    }).toString();
  } else return responde({ error: "peticion" }, 400);

  const k = id ? "v:" + id : "q:" + q;
  if (cache.has(k)) return responde(cache.get(k));
  usos.set(token, [...u, ahora]);
  if (usos.size > 5000) usos.clear();
  const r = await fetch(url);
  const d = await r.json();
  if (!r.ok) {
    const motivo = d?.error?.errors?.[0]?.reason ?? "";
    console.error("youtube", r.status, motivo);
    return responde({ error: /quota|rateLimit/i.test(motivo) || r.status === 429 ? "cupo" : "youtube" }, 502);
  }
  // deno-lint-ignore no-explicit-any
  const items = (d.items ?? []) as any[];
  const sale = id
    ? { canciones: items.map((x) => ({ ...ficha(x.id, x.snippet), incrustable: x.status.embeddable })) }
    : { canciones: items.map((x) => ficha(x.id.videoId, x.snippet)) };
  if (cache.size > 2000) cache.clear();
  cache.set(k, sale);
  return responde(sale);
});
