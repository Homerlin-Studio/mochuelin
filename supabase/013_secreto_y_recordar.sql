-- Mochuelín: en las jornadas con «Sorpresa al final» nadie recibe quién ha puesto ya su plato, solo cuántas personas lo han hecho.
-- Además, el anfitrión puede recordar el plato a quien falta, y el aviso automático sale 5 días antes y 1 día antes.
-- Se puede ejecutar más de una vez. Necesita 010 y 011.
begin;
-- Los recordatorios a mano llevan en «de» al anfitrión; los automáticos no llevan a nadie
create or replace function jornadas.ultimo_recordatorio(jornada uuid) returns timestamptz language sql stable set search_path = '' as $$
  select max(a.creado) from jornadas.aviso a where a.jornada_id = jornada and a.tipo = 'recordatorio' and a.de is not null
$$;

-- Quienes ya han entrado y no tienen plato, sin contar al anfitrión
create or replace function jornadas.sin_plato(jornada uuid) returns uuid[] language sql stable set search_path = '' as $$
  select coalesce(array_agg(c.id), '{}') from jornadas.comensal c where c.jornada_id = jornada and not c.anfitrion and not c.quitada and c.cuenta_id is not null
     and not exists (select 1 from jornadas.plato p where p.comensal_id = c.id)
$$;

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
        -- con «Sorpresa al final» cada móvil recibe solo sus platos: saber quién acaba de traer uno delata al autor
        'platos', case when c.id = yo.id or j.autoria = 'nombre' or j.estado = 'terminada' then (select count(*) from jornadas.plato p where p.comensal_id = c.id) end
      ) order by c.anfitrion desc, c.creado, c.nombre), '[]') from jornadas.comensal c where c.jornada_id = j.id),
    'recordar', case when yo.anfitrion then jsonb_build_object('ultimo', jornadas.ultimo_recordatorio(j.id), 'faltan', cardinality(jornadas.sin_plato(j.id))) end,
    'con_plato', (select count(distinct p.comensal_id) from jornadas.plato p where p.jornada_id = j.id),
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
  ) || jornadas.recuerdo_de(j, yo) || jornadas.avisos_de(j, yo) || jornadas.alergias_de(j, yo)
$$;

-- El anfitrión se lo recuerda, de una vez, a quienes ya han entrado y no tienen plato. Devuelve cuántos son, nunca quiénes.
create or replace function public.jg_recordar(codigo text, token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal; ids uuid[]; txt text; ultimo timestamptz;
begin
  select * into j from jornadas.jornada x where x.codigo = lower(jg_recordar.codigo) for update;
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  yo := jornadas.quien(j.id, token);
  if yo.id is null then perform jornadas.falla('Tu móvil ya no está vinculado a esta jornada.'); end if;
  if not yo.anfitrion then perform jornadas.falla('Eso solo puede hacerlo el anfitrión.'); end if;
  if j.estado <> 'abierta' then perform jornadas.falla('El menú ya está cerrado.'); end if;
  ultimo := jornadas.ultimo_recordatorio(j.id);
  if ultimo > now() - interval '6 hours' then
    perform jornadas.falla('Ya se lo has recordado hace poco. Podrás repetirlo a las ' || to_char((ultimo + interval '6 hours') at time zone 'Europe/Madrid', 'HH24:MI') || '.');
  end if;
  ids := jornadas.sin_plato(j.id);
  if cardinality(ids) = 0 then perform jornadas.falla('Todos los que han entrado ya tienen plato.'); end if;
  txt := yo.nombre || ' te recuerda que falta tu plato. Apúntalo y ponle canción.';
  insert into jornadas.aviso (jornada_id, tipo, texto, de, para) select j.id, 'recordatorio', txt, yo.id, unnest(ids);
  insert into jornadas.cola (cuenta_id, titulo, texto, ruta) select c.cuenta_id, j.nombre, txt, 'j/' || j.codigo || '/avisos' from jornadas.comensal c
   where c.id = any(ids) and exists (select 1 from jornadas.suscripcion s where s.cuenta_id = c.cuenta_id);
  if found then perform jornadas.llama('cola'); end if;
  update jornadas.jornada x set rev = x.rev + 1 where x.id = j.id returning * into j;
  return jornadas.vista(j, yo) || jsonb_build_object('recordados', cardinality(ids));
end $$;
revoke all on function public.jg_recordar(text, text) from public, authenticated;
grant execute on function public.jg_recordar(text, text) to anon;

create or replace function public.jg_srv_recordatorios() returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; salida jsonb := '[]'; t text; txt text; cuando text;
begin
  perform pg_advisory_xact_lock(7203002);
  if extract(hour from now() at time zone 'Europe/Madrid') not between 9 and 21 then return salida; end if;
  for r in
    select m.id, m.cuenta_id, j.id jornada, j.creada, j.codigo, j.nombre, j.fecha, j.estado = 'abierta' and not exists (select 1 from jornadas.plato p where p.comensal_id = m.id) sin_plato,
      (j.fecha at time zone 'Europe/Madrid')::date - (now() at time zone 'Europe/Madrid')::date dias,
      to_char(j.fecha at time zone 'Europe/Madrid', 'HH24:MI') hora
    from jornadas.jornada j join jornadas.comensal m on m.jornada_id = j.id join jornadas.cuenta c on c.id = m.cuenta_id
    where j.estado in ('abierta', 'cerrada') and j.fecha > now() and j.fecha <= now() + interval '6 days' and not c.bloqueada
      and exists (select 1 from jornadas.suscripcion s where s.cuenta_id = m.cuenta_id)
  loop
    cuando := case r.dias when 0 then 'Hoy' when 1 then 'Mañana' when 2 then 'Pasado mañana' else 'En ' || r.dias || ' días' end;
    if r.fecha <= now() + interval '4 hours' then
      t := 'horas'; txt := cuando || ' a las ' || r.hora || '. ' || case when r.sin_plato then '¡Aún falta tu plato!' else 'Ve preparando el apetito.' end;
    elsif (r.fecha <= now() + interval '24 hours' and (r.dias = 1 or r.sin_plato))
      or (r.dias = 1 and extract(hour from now() at time zone 'Europe/Madrid') = 21) then -- cenas a partir de las 22: antes de que empiece el silencio de la noche
      t := 'dia'; txt := cuando || ' a las ' || r.hora || '. ' || case when r.sin_plato then 'Todavía no has apuntado tu plato ni su canción.' else 'Tu plato ya está apuntado.' end;
      if not r.sin_plato and not exists (select 1 from jornadas.plato p where p.comensal_id = r.id) then txt := cuando || ' a las ' || r.hora || '. ¡Te esperan a la mesa!'; end if;
    elsif r.fecha > now() + interval '24 hours' and r.dias <= 5 and r.sin_plato and r.creada < now() - interval '6 hours' then
      -- si el anfitrión se lo acaba de recordar, este espera
      if exists (select 1 from jornadas.aviso a where a.para = r.id and a.tipo = 'recordatorio' and a.de is not null and a.creado > now() - interval '1 day') then continue; end if;
      t := 'plato'; txt := cuando || ' es la jornada y falta tu plato. Apúntalo y ponle canción.';
    else continue; end if;
    insert into jornadas.recordatorio (comensal_id, tipo, fecha) values (r.id, t, r.fecha) on conflict do nothing;
    if found then
      insert into jornadas.aviso (jornada_id, tipo, texto, para) values (r.jornada, 'recordatorio', txt, r.id);
      update jornadas.jornada x set rev = x.rev + 1 where x.id = r.jornada;
      salida := salida || jsonb_build_array(jsonb_build_object('titulo', r.nombre, 'texto', txt, 'ruta', 'j/' || r.codigo || '/avisos', 'moviles', jornadas.moviles(r.cuenta_id)));
    end if;
  end loop;
  return salida;
end $$;

revoke all on function jornadas.ultimo_recordatorio(uuid), jornadas.sin_plato(uuid) from public, anon, authenticated;
revoke all on function jornadas.vista(jornadas.jornada, jornadas.comensal) from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
