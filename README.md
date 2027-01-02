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

## Cuentas y notificaciones

- `supabase/002_cuentas.sql`: cuentas propias (no usa Supabase Auth), sesiones, notificaciones, recordatorios y administración. Cambia `CORREO_ADMIN` antes de ejecutarlo. Para poner la contraseña de la administración sin correo: `select jornadas.codigo_admin();` en el editor SQL y, en la web, «He olvidado la contraseña» → «Ya tengo un código».
- `supabase/functions/jg-cuenta`: correo y contraseña (un código solo para confirmar o recuperar), entrada con Google, envío de notificaciones. Sin verificación de JWT. Secretos: `MOCHUELIN_RESEND_KEY` y, para Google, `MOCHUELIN_GOOGLE_ID`.
- `pg_cron` llama a la función cada 15 minutos para los recordatorios.
- `js/direccion.js`: sugerencias de direcciones con CartoCiudad (IGN, CC BY 4.0).
- Pruebas: `tests/servidor.mjs` (con `FUNCION` apuntando a la función compilada), `tests/reglas.mjs`, `tests/avisos.mjs`, `tests/estadisticas.mjs` y `tests/guia.mjs`.
- Guía de uso (`#/guia`) en `js/guia.js`: si cambia el texto de un botón, `node tests/guia.mjs` avisa.

## Avatares

- `js/avatares.js`: catálogo de mochuelines por categorías, hecho de piezas reutilizables. Para añadir uno basta una línea en `CATEGORIAS`; las claves son letras minúsculas y no se cambian, porque se guardan en la cuenta.
- `supabase/004_autores.sql`: retira el modo «autor siempre secreto». Al terminar, los nombres se ven siempre.
- `supabase/003_avatares.sql`: guarda el avatar elegido. Sin él, la web da a cada persona uno al azar.
- `js/dibujos.js`: dibujo de cada plato sin foto, elegido por las palabras del título. Para que reconozca una comida nueva basta añadir la palabra a la lista de su dibujo.

## Final de la jornada

- `supabase/005_recuerdo.sql`: votaciones especiales tras el último plato, entrega de premios, foto recuerdo y recuerdo (función `jg_recuerdo`). Incluye 004. Sin él, la web termina en el podio y enseña un recuerdo sin premios ni foto.
- `supabase/006_avisos_mesa.sql`: avisos a toda la mesa por cada plato y cada cosa de la despensa.
- `supabase/007_conservar.sql`: una jornada empezada la quita cada uno de su lista, sin borrarla a los demás, y las estadísticas no bajan.
- `supabase/008_campana.sql`: campanita con los avisos de cada jornada, aviso al unirse alguien y «causar baja» con motivo. Los push abren la campanita.
- `supabase/009_avisos_personales.sql`: cada uno ve los avisos desde que se une y puede marcarlos como leídos o eliminarlos (función `jg_avisos`).
- `supabase/010_alergias.sql`: alergias en el perfil, confirmadas en cada jornada y a la vista de la mesa (función `jg_alergias`). Se borran de la jornada al terminar.
- `supabase/011_cambio_fecha.sql`: aviso a los comensales si cambia el día o la hora.
- `supabase/012_estadisticas.sql`: hechos y recuentos de uso, y el resumen para la administración (`jg_uso`, `jg_estadisticas`).
- `supabase/013_secreto_y_recordar.sql`: con «Sorpresa al final» no se envía quién ha traído ya su plato, solo cuántos; el anfitrión recuerda el plato a quien falta (`jg_recordar`) y el aviso automático sale 5 días y 1 día antes.
- `supabase/015_clases.sql`: cada plato dice qué es (croquetas, ensalada, pollo…) y no puede haber dos iguales en una jornada (`jg_repetida` lo avisa al elegir, sin enseñar lo que hay). Sustituye a 014 (ingredientes principales). Sin él, la web no enseña la pregunta.
- `supabase/016_campana_de_plata.sql`: lo que no dice qué es sale bajo una campana que se abre al servirlo. Hasta entonces nadie más recibe qué es, y el primer orden del menú lo pone la base de datos (`jornadas.peso`, igual que `js/orden.js`).
- `supabase/017_foto_sorpresa.sql`: con «Sorpresa al final», la foto tampoco llega a los demás hasta que se sirve el plato.
- `supabase/018_como_se_come.sql`: «¿Cómo se come?» sigue la misma regla que la foto, también en la carta.
- `js/clases.js`: lista de clases y cómo se reconocen; `js/elegir-clase.js`, la pregunta. La lista está también en la base de datos: si cambia una, cambia la otra (`node tests/clases.mjs` lo comprueba).
- `js/recuerdo.js` dibuja el resumen animado y el menú recuerdo; `js/resumen.js` son sus pantallas. `#/ejemplo` enseña uno inventado (`js/ejemplo.js`).
- El vídeo descargado lleva una melodía propia: las canciones de YouTube no se pueden guardar.
