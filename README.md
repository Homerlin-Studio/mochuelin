# Mochuelín

Jornadas gastronómicas y musicales en casa: cada comensal trae un plato y su canción.

Web estática sin compilación (HTML, CSS y módulos JS), lista para GitHub Pages. Los datos compartidos viven en Supabase.

## Poner en marcha
1. **Base de datos:** ejecuta `supabase/001_jornadas.sql`. Todo queda en el esquema `jornadas`, aparte de lo demás; en `public` solo añade cinco funciones `jg_*`. `supabase/999_desinstalar.sql` lo quita entero.
2. **Conexión:** pon en `js/config.js` la URL y la clave *publishable* de Supabase. Sin ellas, la app funciona en modo de prueba.
3. **Buscador de canciones:** despliega `supabase/functions/jg-musica` sin verificación de JWT y guarda la clave de YouTube Data API v3 como secreto `YOUTUBE_KEY` en Supabase. No la pongas en el repositorio. YouTube permite 100 búsquedas al día por defecto; sin clave, se puede pegar un enlace.

## Cómo está hecho
- `js/app.js` pantallas · `js/api.js` conexión · `js/demo.js` jornada de prueba · `js/orden.js` criterio del menú y del podio
- `js/carta.js` plantillas de carta y PDF · `js/mochuelin.js` mascota y estrellas · `js/musica.js` YouTube
- Los secretos (autores, votos, medias) se filtran en la base de datos, nunca en el navegador.

## Pruebas
Con un Postgres local en `/tmp:5544`, un rol `anon` y la migración aplicada: `node tests/servidor.mjs` y, en otra terminal, `node tests/reglas.mjs`.

Letras: Google Fonts (licencia OFL y Apache). Bibliotecas: Preact, HTM y qrcode-generator (MIT).
