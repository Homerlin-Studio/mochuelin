-- Mochuelín: con «Sorpresa al final», la foto de un plato solo la ve quien la puso hasta que se sirve.
-- Se puede ejecutar más de una vez. Necesita 016.
begin;
create or replace function jornadas.foto_visible(j jornadas.jornada, p jornadas.plato, yo uuid) returns boolean language sql immutable set search_path = '' as $$
  select j.autoria = 'nombre' or j.estado = 'terminada' or p.servido is not null or coalesce(p.comensal_id = yo, false)
$$;

create or replace function jornadas.vista(j jornadas.jornada, yo jornadas.comensal) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'codigo', j.codigo, 'nombre', j.nombre, 'fecha', j.fecha, 'lugar', j.lugar, 'mapa', j.mapa,
    'autoria', j.autoria, 'votaciones', j.votaciones, 'votos_anonimos', j.votos_anonimos,
    'un_plato', j.un_plato, 'orden_modo', j.orden_modo, 'estado', j.estado,
    'plantilla', j.plantilla, 'formato', j.formato, 'playlist', j.playlist,
    'plato_actual', j.plato_actual, 'votando', j.votando, 'rev', j.rev, 
    'con_clases', true,
    'yo', yo.id,
    'comensales', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'nombre', c.nombre, 'anfitrion', c.anfitrion, 'color', c.color, 'avatar', jornadas.avatar_de(c.cuenta_id, c.id),
        'vinculado', c.token_hash is not null or c.cuenta_id is not null,
        -- con «Sorpresa al final» cada móvil recibe solo sus platos: saber quién acaba de traer uno delata al autor
        'platos', case when c.id = yo.id or j.autoria = 'nombre' or j.estado = 'terminada' then (select count(*) from jornadas.plato p where p.comensal_id = c.id) end
      ) order by c.anfitrion desc, c.creado, c.nombre), '[]') from jornadas.comensal c where c.jornada_id = j.id),
    'recordar', case when yo.anfitrion then jsonb_build_object('ultimo', jornadas.ultimo_recordatorio(j.id), 'faltan', cardinality(jornadas.sin_plato(j.id))) end,
    'con_plato', (select count(distinct p.comensal_id) from jornadas.plato p where p.jornada_id = j.id),
    'platos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'tipo', p.tipo, 'titulo', p.titulo, 'como_comer', p.como_comer, 
        -- hasta que se sirve, qué es y en qué parte del menú va solo lo sabe quien lo apuntó; los demás reciben como mucho el dibujo elegido
        'destapado', p.servido is not null or j.estado = 'terminada',
        'clase', case when p.comensal_id = yo.id or p.servido is not null or j.estado = 'terminada' then p.clase end,
        'categoria', case when p.comensal_id = yo.id or p.servido is not null or j.estado = 'terminada' then p.categoria
                          else 'otro' || coalesce(':' || nullif(split_part(p.categoria, ':', 2), ''), '') end, 'cancion', p.cancion, 
        -- con «Sorpresa al final» la foto también espera bajo la campana
        'foto', case when jornadas.foto_visible(j, p, yo.id) then p.foto_id end,
        'foto_tapada', p.foto_id is not null and not jornadas.foto_visible(j, p, yo.id),
        'orden', p.orden, 'servido', p.servido, 'mio', p.comensal_id = yo.id,
        'autor', case when p.comensal_id = yo.id or j.autoria = 'nombre'
                        or (j.autoria = 'final' and j.estado = 'terminada') then p.comensal_id end,
        'peticion', case when yo.anfitrion or p.comensal_id = yo.id then p.peticion end,
        'peticion_estado', case when yo.anfitrion or p.comensal_id = yo.id then p.peticion_estado end,
        'peticion_respuesta', case when yo.anfitrion or p.comensal_id = yo.id then p.peticion_respuesta end,
        'mi_voto', (select v.estrellas from jornadas.voto v where v.plato_id = p.id and v.comensal_id = yo.id),
        'n_votos', (select count(*) from jornadas.voto v where v.plato_id = p.id),
        'media', case when j.estado = 'terminada' then
            (select round(avg(v.estrellas), 2) from jornadas.voto v where v.plato_id = p.id) end,
        'cincos', case when j.estado = 'terminada' then
            (select count(*) from jornadas.voto v where v.plato_id = p.id and v.estrellas = 5) end,
        'votos', case when j.estado = 'terminada' and not j.votos_anonimos then
            (select jsonb_agg(jsonb_build_object('c', v.comensal_id, 'e', v.estrellas) order by v.estrellas desc)
               from jornadas.voto v where v.plato_id = p.id) end
        -- mientras no hay orden se devuelven por id (al azar): el orden de llegada delataría al autor
      ) order by p.orden nulls last, p.id), '[]') from jornadas.plato p where p.jornada_id = j.id),
    'aportes', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'comensal', a.comensal_id, 'texto', a.texto) order by a.creado), '[]')
        from jornadas.aporte a where a.jornada_id = j.id)
  ) || jornadas.recuerdo_de(j, yo) || jornadas.avisos_de(j, yo) || jornadas.alergias_de(j, yo)
$$;

create or replace function public.jg_foto(codigo text, token text, foto uuid) returns text
language sql stable security definer set search_path = '' as $$
  select x.datos from (
    select f.id, f.datos, p.jornada_id from jornadas.foto f join jornadas.plato p on p.id = f.plato_id join jornadas.jornada g on g.id = p.jornada_id
     where f.id = jg_foto.foto and jornadas.foto_visible(g, p, (jornadas.quien(g.id, jg_foto.token)).id)
    union all select r.id, r.datos, r.jornada_id from jornadas.foto_recuerdo r where r.id = jg_foto.foto) x
    join jornadas.jornada j on j.id = x.jornada_id
   where j.codigo = lower(jg_foto.codigo) and (jornadas.quien(j.id, jg_foto.token)).id is not null
$$;

revoke all on function jornadas.foto_visible(jornadas.jornada, jornadas.plato, uuid), jornadas.vista(jornadas.jornada, jornadas.comensal) from public, anon, authenticated;
revoke all on function public.jg_foto(text, text, uuid) from public, authenticated;
grant execute on function public.jg_foto(text, text, uuid) to anon;
notify pgrst, 'reload schema';
commit;
