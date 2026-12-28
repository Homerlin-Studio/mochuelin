-- Mochuelín: cada cuenta elige su avatar y lo lleva a todas sus jornadas. Se puede ejecutar más de una vez.
begin;
alter table jornadas.cuenta add column if not exists avatar text check (avatar ~ '^[a-z]{2,20}-[0-9]{1,2}$');

-- El elegido en el perfil o, si no hay, una semilla: la web saca de ella siempre el mismo mochuelo al azar (js/avatares.js).
create or replace function jornadas.avatar_de(cuenta uuid, comensal uuid) returns text language sql stable set search_path = '' as $$
  select coalesce((select x.avatar from jornadas.cuenta x where x.id = cuenta), '~' || substr(md5(coalesce(cuenta, comensal)::text), 1, 10))
$$;
revoke all on function jornadas.avatar_de(uuid, uuid) from public, anon, authenticated;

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
  )
$$;

create or replace function public.jg_ver(codigo text, token text default null, rev bigint default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal;
begin
  select * into j from jornadas.jornada x where x.codigo = lower(jg_ver.codigo);
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  if token is not null then
    yo := jornadas.quien(j.id, token);
  end if;
  if yo.id is null then
    return jsonb_build_object('invitacion', true, 'codigo', j.codigo, 'nombre', j.nombre, 'fecha', j.fecha,
      'estado', j.estado, 'comensales', (select jsonb_agg(jsonb_build_object(
        'id', c.id, 'nombre', c.nombre, 'anfitrion', c.anfitrion, 'color', c.color, 'avatar', jornadas.avatar_de(c.cuenta_id, c.id), 'vinculado', c.token_hash is not null or c.cuenta_id is not null)
        order by c.anfitrion desc, c.creado, c.nombre) from jornadas.comensal c where c.jornada_id = j.id));
  end if;
  if rev = j.rev then return null; end if;
  return jornadas.vista(j, yo);
end $$;

create or replace function public.jg_yo(sesion text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion);
begin
  if c.id is null then return null; end if;
  if c.vista < now() - interval '10 minutes' then update jornadas.cuenta x set vista = now() where x.id = c.id; end if;
  return jsonb_build_object('email', c.email, 'nombre', c.nombre, 'admin', c.admin, 'avatar', jornadas.avatar_de(c.id, c.id),
    'jornadas', (select coalesce(jsonb_agg(jsonb_build_object('codigo', j.codigo, 'nombre', j.nombre, 'fecha', j.fecha,
        'estado', j.estado, 'anfitrion', m.anfitrion) order by j.fecha desc nulls last), '[]')
      from jornadas.comensal m join jornadas.jornada j on j.id = m.jornada_id where m.cuenta_id = c.id));
end $$;

create or replace function public.jg_cuenta(sesion text, accion text, datos jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion);
begin
  if c.id is null then perform jornadas.falla('Vuelve a entrar con tu cuenta.'); end if;
  case accion
  when 'nombre' then
    if jornadas.limpio(datos->>'nombre') is null then perform jornadas.falla('Escribe tu nombre.'); end if;
    update jornadas.cuenta x set nombre = left(jornadas.limpio(datos->>'nombre'), 30) where x.id = c.id;
  when 'avatar' then
    if coalesce(datos->>'avatar', '') !~ '^[a-z]{2,20}-[0-9]{1,2}$' then perform jornadas.falla('Elige otro mochuelín.'); end if;
    update jornadas.cuenta x set avatar = datos->>'avatar' where x.id = c.id;
    update jornadas.jornada j set rev = j.rev + 1 from jornadas.comensal m where m.jornada_id = j.id and m.cuenta_id = c.id;
  when 'suscribir' then
    insert into jornadas.suscripcion (endpoint, cuenta_id, p256dh, auth)
    values (datos->>'endpoint', c.id, datos->>'p256dh', datos->>'auth')
    on conflict (endpoint) do update set cuenta_id = excluded.cuenta_id, p256dh = excluded.p256dh, auth = excluded.auth;
    -- como mucho diez móviles por cuenta
    delete from jornadas.suscripcion s where s.cuenta_id = c.id and s.endpoint not in
      (select y.endpoint from jornadas.suscripcion y where y.cuenta_id = c.id order by (y.endpoint = datos->>'endpoint') desc, y.creada desc limit 10);
  when 'desuscribir' then
    delete from jornadas.suscripcion s where s.endpoint = datos->>'endpoint' and s.cuenta_id = c.id;
  when 'vincular' then -- jornadas de antes de las cuentas
    update jornadas.comensal m set cuenta_id = c.id, token_hash = null from jornadas.jornada j
     where j.id = m.jornada_id and j.codigo = lower(datos->>'codigo') and m.token_hash = jornadas.hash(datos->>'token')
       and not exists (select 1 from jornadas.comensal o where o.jornada_id = j.id and o.cuenta_id = c.id);
  when 'salir' then
    delete from jornadas.suscripcion s where s.endpoint = datos->>'endpoint' and s.cuenta_id = c.id;
    delete from jornadas.sesion s where s.hash = jornadas.hash(sesion);
  when 'borrar' then
    perform jornadas.borrar_cuenta(c.id);
  else perform jornadas.falla('Acción desconocida.');
  end case;
  return jsonb_build_object('ok', true);
end $$;

notify pgrst, 'reload schema';
commit;
