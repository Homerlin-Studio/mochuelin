-- Mochuelín: premios extra, foto recuerdo y recuerdo de la jornada. Se puede ejecutar más de una vez.
-- Incluye 004: los nombres de los autores se ven siempre al terminar. Necesita 001, 002 y 003.
begin;
update jornadas.jornada set autoria = 'final', rev = rev + 1 where autoria = 'secreto';

-- Tras el podio, el anfitrión va abriendo: premios (se vota) · foto (premios descubiertos) · recuerdo (para todos).
alter table jornadas.jornada add column if not exists fin text not null default 'podio' check (fin in ('podio', 'premios', 'foto', 'recuerdo'));

create table if not exists jornadas.premio_voto (
  jornada_id uuid not null references jornadas.jornada(id) on delete cascade,
  premio text not null check (premio in ('maridaje', 'presentacion', 'loco')),
  comensal_id uuid not null references jornadas.comensal(id) on delete cascade,
  plato_id uuid not null references jornadas.plato(id) on delete cascade,
  primary key (premio, comensal_id)
);
create index if not exists premio_voto_jornada on jornadas.premio_voto (jornada_id);
create table if not exists jornadas.foto_recuerdo (
  jornada_id uuid primary key references jornadas.jornada(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  datos text not null check (char_length(datos) <= 900000 and datos ~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$')
);
alter table jornadas.premio_voto enable row level security;
alter table jornadas.foto_recuerdo enable row level security;
revoke all on jornadas.premio_voto, jornadas.foto_recuerdo from public, anon, authenticated;

-- Los ganadores no salen de aquí hasta que se cierra la votación. Nunca se dice quién votó qué.
create or replace function jornadas.recuerdo_de(j jornadas.jornada, yo jornadas.comensal) returns jsonb
language sql stable set search_path = '' as $$
  select case when j.estado <> 'terminada' then '{}'::jsonb else jsonb_build_object(
    'fin', j.fin,
    'foto_recuerdo', (select f.id from jornadas.foto_recuerdo f where f.jornada_id = j.id),
    'premios', (select jsonb_agg(jsonb_build_object('id', q.id,
        'n_votos', (select count(*) from jornadas.premio_voto v where v.jornada_id = j.id and v.premio = q.id),
        'mio', (select v.plato_id from jornadas.premio_voto v where v.comensal_id = yo.id and v.premio = q.id),
        'ganan', case when j.fin in ('foto', 'recuerdo') then (
          select coalesce(jsonb_agg(g.plato_id order by g.plato_id), '[]') from (
            select v.plato_id, rank() over (order by count(*) desc) r from jornadas.premio_voto v
             where v.jornada_id = j.id and v.premio = q.id group by v.plato_id) g where g.r = 1) end) order by q.o)
      from (values ('maridaje', 1), ('presentacion', 2), ('loco', 3)) q(id, o))) end
$$;
revoke all on function jornadas.recuerdo_de(jornadas.jornada, jornadas.comensal) from public, anon, authenticated;

create or replace function jornadas.vista(j jornadas.jornada, yo jornadas.comensal) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'codigo', j.codigo, 'nombre', j.nombre, 'fecha', j.fecha, 'lugar', j.lugar, 'mapa', j.mapa,
    'autoria', j.autoria, 'votaciones', j.votaciones, 'votos_anonimos', j.votos_anonimos,
    'un_plato', j.un_plato, 'orden_modo', j.orden_modo, 'estado', j.estado,
    'plantilla', j.plantilla, 'formato', j.formato, 'playlist', j.playlist,
    'plato_actual', j.plato_actual, 'votando', j.votando, 'rev', j.rev,
    'yo', yo.id,
    'comensales', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'nombre', c.nombre, 'anfitrion', c.anfitrion, 'color', c.color, 'avatar', jornadas.avatar_de(c.cuenta_id, c.id),
        'vinculado', c.token_hash is not null or c.cuenta_id is not null,
        'platos', (select count(*) from jornadas.plato p where p.comensal_id = c.id)
      ) order by c.anfitrion desc, c.creado, c.nombre), '[]') from jornadas.comensal c where c.jornada_id = j.id),
    'platos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'tipo', p.tipo, 'titulo', p.titulo, 'como_comer', p.como_comer,
        'categoria', p.categoria, 'cancion', p.cancion, 'foto', p.foto_id,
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
  ) || jornadas.recuerdo_de(j, yo)
$$;

create or replace function public.jg_foto(codigo text, token text, foto uuid) returns text
language sql stable security definer set search_path = '' as $$
  select x.datos from (
    select f.id, f.datos, p.jornada_id from jornadas.foto f join jornadas.plato p on p.id = f.plato_id where f.id = jg_foto.foto
    union all select r.id, r.datos, r.jornada_id from jornadas.foto_recuerdo r where r.id = jg_foto.foto) x
    join jornadas.jornada j on j.id = x.jornada_id
   where j.codigo = lower(jg_foto.codigo) and (jornadas.quien(j.id, jg_foto.token)).id is not null
$$;

create or replace function public.jg_recuerdo(codigo text, token text, accion text, datos jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal; p jornadas.plato; orden text[] := array['podio', 'premios', 'foto', 'recuerdo'];
begin
  select * into j from jornadas.jornada x where x.codigo = lower(jg_recuerdo.codigo) for update;
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  yo := jornadas.quien(j.id, token);
  if yo.id is null then perform jornadas.falla('Tu móvil ya no está vinculado a esta jornada.'); end if;
  if j.estado <> 'terminada' then perform jornadas.falla('La jornada todavía no ha terminado.'); end if;
  if accion in ('paso', 'foto') and not yo.anfitrion then perform jornadas.falla('Eso solo puede hacerlo el anfitrión.'); end if;

  case accion
  when 'votar' then
    if j.fin <> 'premios' then perform jornadas.falla('La votación de los premios está cerrada.'); end if;
    select * into p from jornadas.plato x where x.id = (datos->>'plato')::uuid and x.jornada_id = j.id;
    if p.id is null then perform jornadas.falla('Ese plato no está en el menú.'); end if;
    if p.comensal_id = yo.id then perform jornadas.falla('No vale votarse a uno mismo.'); end if;
    if datos->>'premio' = 'maridaje' and p.cancion is null then perform jornadas.falla('Ese plato no tiene canción.'); end if;
    insert into jornadas.premio_voto (jornada_id, premio, comensal_id, plato_id) values (j.id, datos->>'premio', yo.id, p.id)
    on conflict (premio, comensal_id) do update set plato_id = excluded.plato_id;

  when 'paso' then -- solo hacia delante; repetir el mismo paso no hace nada
    if array_position(orden, datos->>'a') is null then perform jornadas.falla('Paso desconocido.'); end if;
    if array_position(orden, datos->>'a') <= array_position(orden, j.fin) then return jornadas.vista(j, yo); end if;
    update jornadas.jornada x set fin = datos->>'a' where x.id = j.id;
    if datos->>'a' = 'recuerdo' then
      insert into jornadas.cola (cuenta_id, titulo, texto, ruta)
      select distinct c.cuenta_id, j.nombre, 'Ya está listo el recuerdo de la jornada. ¡Ábrelo y descárgalo!', 'j/' || j.codigo from jornadas.comensal c
       where c.jornada_id = j.id and c.id <> yo.id and exists (select 1 from jornadas.suscripcion s where s.cuenta_id = c.cuenta_id);
      if found then perform jornadas.llama('cola'); end if;
    end if;

  when 'foto' then -- null = quitar
    if j.fin not in ('foto', 'recuerdo') then perform jornadas.falla('Todavía no toca la foto.'); end if;
    delete from jornadas.foto_recuerdo f where f.jornada_id = j.id;
    if datos->>'foto' is not null then insert into jornadas.foto_recuerdo (jornada_id, datos) values (j.id, datos->>'foto'); end if;

  else perform jornadas.falla('Acción desconocida.');
  end case;
  update jornadas.jornada x set rev = x.rev + 1 where x.id = j.id returning * into j;
  return jornadas.vista(j, yo);
end $$;
revoke all on function public.jg_recuerdo(text, text, text, jsonb) from public, authenticated;
grant execute on function public.jg_recuerdo(text, text, text, jsonb) to anon;

notify pgrst, 'reload schema';
commit;
