-- Mochuelín: alergias de los comensales. Se guardan en el perfil y cada persona las confirma en cada jornada.
-- La mesa las ve con su nombre; quien ya ha puesto plato recibe un aviso para que lo revise.
-- Son datos de salud: al terminar la jornada se borran de ella y de sus avisos. Se puede ejecutar más de una vez. Necesita 009.
begin;
alter table jornadas.cuenta add column if not exists alergias jsonb check (pg_column_size(alergias) < 2000);
alter table jornadas.cuenta add column if not exists alergias_ok timestamptz; -- cuándo aceptó guardarlas y enseñarlas
alter table jornadas.comensal add column if not exists alergias jsonb;         -- null = aún no lo ha confirmado en esta jornada
alter table jornadas.aviso drop constraint if exists aviso_tipo_check;
alter table jornadas.aviso add constraint aviso_tipo_check check (tipo in ('entra', 'baja', 'plato', 'despensa', 'peticion', 'respuesta', 'recordatorio', 'recuerdo', 'alergia'));

-- Solo entra lo que está en la lista, sea lo que sea lo que mande el móvil. Sin nada que avisar queda {}
create or replace function jornadas.alergias_limpias(d jsonb) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'alergenos', (select jsonb_object_agg(e.key, e.value) from jsonb_each_text(case when jsonb_typeof(d->'alergenos') = 'object' then d->'alergenos' else '{}' end) e
      where e.value in ('alergia', 'intolerancia') and e.key in ('gluten', 'leche', 'huevo', 'cascara', 'cacahuete', 'pescado', 'crustaceos', 'moluscos', 'soja', 'sesamo', 'mostaza', 'apio', 'altramuz', 'sulfitos')),
    'dieta', (select jsonb_agg(distinct x) from jsonb_array_elements_text(case when jsonb_typeof(d->'dieta') = 'array' then d->'dieta' else '[]' end) x
      where x in ('vegetariana', 'vegana', 'sin_cerdo', 'sin_alcohol', 'embarazo')),
    'otras', left(jornadas.limpio(d->>'otras'), 120)))
$$;
create or replace function jornadas.alergias_texto(a jsonb) returns text language sql stable set search_path = '' as $$
  with n(k, t, o) as (values ('gluten', 'gluten', 1), ('leche', 'leche', 2), ('huevo', 'huevo', 3), ('cascara', 'frutos secos', 4), ('cacahuete', 'cacahuetes', 5), ('pescado', 'pescado', 6),
      ('crustaceos', 'crustáceos', 7), ('moluscos', 'moluscos', 8), ('soja', 'soja', 9), ('sesamo', 'sésamo', 10), ('mostaza', 'mostaza', 11), ('apio', 'apio', 12), ('altramuz', 'altramuces', 13), ('sulfitos', 'sulfitos', 14)),
    g as (select a->'alergenos'->>n.k grado, array_agg(n.t order by n.o) l from n where a->'alergenos' ? n.k group by 1),
    d(k, t, o) as (values ('vegetariana', 'dieta vegetariana', 1), ('vegana', 'dieta vegana', 2), ('sin_cerdo', 'sin cerdo', 3), ('sin_alcohol', 'sin alcohol', 4), ('embarazo', 'embarazo', 5))
  select nullif(concat_ws('; ',
    (select string_agg(g.grado || ' a ' || case when cardinality(g.l) = 1 then g.l[1] else array_to_string(g.l[1:cardinality(g.l) - 1], ', ') || ' y ' || g.l[cardinality(g.l)] end, '; ' order by g.grado) from g),
    (select string_agg(d.t, ', ' order by d.o) from d where a->'dieta' ? d.k), a->>'otras'), '')
$$;

create or replace function jornadas.alergias_de(j jornadas.jornada, yo jornadas.comensal) returns jsonb language sql stable set search_path = '' as $$
  select case when j.estado = 'terminada' then '{}'::jsonb else jsonb_build_object('alergias_dicho', yo.alergias is not null or yo.cuenta_id is null,
    'alergias', (select coalesce(jsonb_agg(jsonb_build_object('comensal', c.id, 'texto', jornadas.alergias_texto(c.alergias)) order by c.creado, c.nombre), '[]')
      from jornadas.comensal c where c.jornada_id = j.id and c.alergias <> '{}')) end
$$;

create or replace function public.jg_alergias(sesion text, datos jsonb default '{}', codigo text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion); a jsonb := jornadas.alergias_limpias(coalesce(datos, '{}')); r record; o record; j jornadas.jornada; yo jornadas.comensal; esta jornadas.jornada;
begin
  if c.id is null then perform jornadas.falla('Vuelve a entrar con tu cuenta.'); end if;
  if codigo is not null then
    select * into esta from jornadas.jornada x where x.codigo = lower(jg_alergias.codigo);
    if not exists (select 1 from jornadas.comensal m where m.jornada_id = esta.id and m.cuenta_id = c.id) then perform jornadas.falla('Ya no estás en esa jornada.'); end if;
  end if;
  update jornadas.cuenta x set alergias = a, alergias_ok = case when a <> '{}' then now() end where x.id = c.id;
  -- esta mesa y las demás donde ya lo había confirmado
  for r in select m.id, m.jornada_id from jornadas.comensal m join jornadas.jornada x on x.id = m.jornada_id
            where m.cuenta_id = c.id and x.estado <> 'terminada' and (m.alergias is not null or x.id = esta.id) order by m.jornada_id loop
    select * into j from jornadas.jornada x where x.id = r.jornada_id for update;
    select * into yo from jornadas.comensal m where m.id = r.id;
    if yo.id is null or j.estado = 'terminada' or yo.alergias is not distinct from a then continue; end if;
    delete from jornadas.aviso x where x.de = yo.id and x.tipo = 'alergia';
    update jornadas.comensal m set alergias = a where m.id = yo.id;
    if a <> '{}' and j.estado <> 'directo' then
      for o in select m.id from jornadas.comensal m where m.jornada_id = j.id and m.id <> yo.id and exists (select 1 from jornadas.plato p where p.comensal_id = m.id) loop
        perform jornadas.avisa(j, 'alergia', 'Revisa tu plato. ' || yo.nombre || ': ' || jornadas.alergias_texto(a), yo.id, o.id);
      end loop;
    end if;
    update jornadas.jornada x set rev = x.rev + 1 where x.id = j.id;
  end loop;
  if esta.id is null then return jsonb_build_object('ok', true); end if;
  select * into j from jornadas.jornada x where x.id = esta.id; select * into yo from jornadas.comensal m where m.jornada_id = j.id and m.cuenta_id = c.id;
  return jornadas.vista(j, yo);
end $$;
revoke all on function public.jg_alergias(text, jsonb, text) from public, authenticated;
grant execute on function public.jg_alergias(text, jsonb, text) to anon;

-- Si alguien deja su sitio (baja, cuenta borrada o nombre liberado), sus alergias se van con esa persona
create or replace function jornadas.al_soltar() returns trigger language plpgsql set search_path = '' as $$
begin
  delete from jornadas.aviso x where x.de = old.id and x.tipo = 'alergia';
  if tg_op = 'DELETE' then return old; end if;
  new.alergias := null; return new;
end $$;
drop trigger if exists al_soltar on jornadas.comensal;
create trigger al_soltar before delete on jornadas.comensal for each row execute function jornadas.al_soltar();
drop trigger if exists al_soltar_nombre on jornadas.comensal;
create trigger al_soltar_nombre before update of cuenta_id on jornadas.comensal for each row when (old.cuenta_id is distinct from new.cuenta_id) execute function jornadas.al_soltar();

create or replace function jornadas.al_acabar() returns trigger language plpgsql set search_path = '' as $$
begin
  update jornadas.comensal c set alergias = null where c.jornada_id = new.id and c.alergias is not null;
  delete from jornadas.aviso x where x.jornada_id = new.id and x.tipo = 'alergia';
  return null;
end $$;
drop trigger if exists al_acabar on jornadas.jornada;
create trigger al_acabar after update of estado on jornadas.jornada for each row when (new.estado = 'terminada' and old.estado <> 'terminada') execute function jornadas.al_acabar();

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
  ) || jornadas.recuerdo_de(j, yo) || jornadas.avisos_de(j, yo) || jornadas.alergias_de(j, yo)
$$;

create or replace function public.jg_yo(sesion text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion);
begin
  if c.id is null then return null; end if;
  if c.vista < now() - interval '10 minutes' then update jornadas.cuenta x set vista = now() where x.id = c.id; end if;
  return jsonb_build_object('email', c.email, 'nombre', c.nombre, 'admin', c.admin, 'avatar', jornadas.avatar_de(c.id, c.id),
    'jornadas', (select coalesce(jsonb_agg(jsonb_build_object('codigo', j.codigo, 'nombre', j.nombre, 'fecha', j.fecha,
        'estado', j.estado, 'anfitrion', m.anfitrion) order by j.fecha desc nulls last), '[]')
      from jornadas.comensal m join jornadas.jornada j on j.id = m.jornada_id where m.cuenta_id = c.id and not m.quitada), 'conserva', true, 'alergias', coalesce(c.alergias, '{}'), 'alergias_texto', jornadas.alergias_texto(c.alergias));
end $$;

revoke all on function jornadas.alergias_limpias(jsonb), jornadas.alergias_texto(jsonb), jornadas.alergias_de(jornadas.jornada, jornadas.comensal), jornadas.al_soltar(), jornadas.al_acabar(),
  jornadas.vista(jornadas.jornada, jornadas.comensal) from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
