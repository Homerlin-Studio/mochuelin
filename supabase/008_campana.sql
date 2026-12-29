-- Mochuelín: campanita con los avisos de cada jornada, aviso cuando alguien se une y «causar baja» con su motivo.
-- Los push de una jornada abren esa campanita. Se puede ejecutar más de una vez. Necesita 002, 003, 005, 006 y 007.
begin;
create table if not exists jornadas.aviso (
  id bigint generated always as identity primary key,
  jornada_id uuid not null references jornadas.jornada(id) on delete cascade,
  tipo text not null check (tipo in ('entra', 'baja', 'plato', 'despensa', 'peticion', 'respuesta', 'recordatorio', 'recuerdo')),
  texto text not null check (char_length(texto) <= 400),
  de uuid references jornadas.comensal(id) on delete set null,      -- quien lo provoca no lo recibe; nunca sale de la base
  para uuid references jornadas.comensal(id) on delete cascade,     -- null = toda la mesa
  menos uuid references jornadas.comensal(id) on delete set null,
  creado timestamptz not null default now()
);
create index if not exists aviso_jornada on jornadas.aviso (jornada_id, id desc);
create index if not exists aviso_de on jornadas.aviso (de);
create index if not exists aviso_para on jornadas.aviso (para);
create index if not exists aviso_menos on jornadas.aviso (menos);
alter table jornadas.aviso enable row level security;
revoke all on jornadas.aviso from public, anon, authenticated;
alter table jornadas.comensal add column if not exists aviso_visto bigint not null default 0;
alter table jornadas.comensal add column if not exists aviso_desde bigint not null default 0; -- nadie ve los avisos de antes de unirse

-- Lo apunta en la campanita y manda el push a quien tenga los avisos activados
create or replace function jornadas.avisa(j jornadas.jornada, tipo text, texto text, de uuid, para uuid default null, menos uuid default null) returns void
language plpgsql set search_path = '' as $$
begin
  insert into jornadas.aviso (jornada_id, tipo, texto, de, para, menos) values (j.id, avisa.tipo, left(avisa.texto, 400), avisa.de, avisa.para, avisa.menos);
  insert into jornadas.cola (cuenta_id, titulo, texto, ruta)
  select c.cuenta_id, j.nombre, left(avisa.texto, 180), 'j/' || j.codigo || '/avisos' from jornadas.comensal c
   where c.jornada_id = j.id and not c.quitada and c.id is distinct from avisa.de and c.id is distinct from avisa.menos and (avisa.para is null or c.id = avisa.para)
     and exists (select 1 from jornadas.suscripcion s where s.cuenta_id = c.cuenta_id);
  if found then perform jornadas.llama('cola'); end if;
exception when others then raise warning 'mochuelin: %', sqlerrm; -- un aviso que falla nunca impide guardar
end $$;

create or replace function jornadas.avisos_de(j jornadas.jornada, yo jornadas.comensal) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('aviso_visto', yo.aviso_visto, 'avisos', (
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'texto', a.texto, 'creado', a.creado) order by a.id desc), '[]') from (
      select * from jornadas.aviso x where x.jornada_id = j.id and x.id > yo.aviso_desde and x.de is distinct from yo.id and x.menos is distinct from yo.id
         and (x.para is null or x.para = yo.id) order by x.id desc limit 60) a))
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
  ) || jornadas.recuerdo_de(j, yo) || jornadas.avisos_de(j, yo)
$$;

create or replace function jornadas.al_pedir() returns trigger language plpgsql set search_path = '' as $$
declare j jornadas.jornada; autor jornadas.comensal; para uuid; t text; que text := 'respuesta';
begin
  if new.peticion_estado is null or (tg_op = 'UPDATE' and new.peticion is not distinct from old.peticion
     and new.peticion_estado is not distinct from old.peticion_estado and new.peticion_respuesta is not distinct from old.peticion_respuesta) then return null; end if;
  select * into j from jornadas.jornada x where x.id = new.jornada_id;
  select * into autor from jornadas.comensal x where x.id = new.comensal_id;
  if autor.anfitrion then return null; end if;
  if new.peticion_estado = 'pendiente' then
    que := 'peticion'; select x.id into para from jornadas.comensal x where x.jornada_id = j.id and x.anfitrion;
    -- si los platos son anónimos, el aviso tampoco dice de quién es
    t := case when j.autoria = 'nombre' then autor.nombre || ' te pide algo' else 'Te piden algo' end || ' para «' || new.titulo || '»: ' || new.peticion;
  else
    para := autor.id;
    t := case new.peticion_estado when 'ok' then 'Concedido' else 'Hay un problema' end || ' para «' || new.titulo || '»: ' || coalesce(new.peticion_respuesta, new.peticion);
  end if;
  perform jornadas.avisa(j, que, t, null, para);
  return null;
end $$;

create or replace function jornadas.al_traer() returns trigger language plpgsql set search_path = '' as $$
declare j jornadas.jornada; quien jornadas.comensal; t text; casa uuid;
begin
  select * into j from jornadas.jornada x where x.id = new.jornada_id;
  select * into quien from jornadas.comensal x where x.id = new.comensal_id;
  if tg_table_name = 'plato' then
    -- al anfitrión ya le llega la petición de ese mismo plato
    if new.peticion_estado is not null then select x.id into casa from jornadas.comensal x where x.jornada_id = j.id and x.anfitrion; end if;
    -- con «Sorpresa al final» el aviso no dice de quién es
    t := case when j.autoria = 'nombre' then quien.nombre || ' trae ' else 'Hay un plato nuevo: ' end || new.titulo;
  else
    t := quien.nombre || ' añade a la despensa: ' || new.texto;
  end if;
  perform jornadas.avisa(j, case tg_table_name when 'plato' then 'plato' else 'despensa' end, t, quien.id, null, casa);
  return null;
exception when others then raise warning 'mochuelin: %', sqlerrm; return null; -- un aviso que falla nunca impide guardar
end $$;

create or replace function jornadas.al_entrar() returns trigger language plpgsql set search_path = '' as $$
declare j jornadas.jornada;
begin
  if new.anfitrion or new.cuenta_id is null then return null; end if;
  if tg_op = 'UPDATE' then -- pasar una jornada antigua a la cuenta no es entrar
    if old.cuenta_id is not null or old.token_hash is not null then return null; end if;
  end if;
  select * into j from jornadas.jornada x where x.id = new.jornada_id;
  -- cada uno ve los avisos desde que se une: los anteriores no le salen
  update jornadas.comensal x set (aviso_desde, aviso_visto) = (select coalesce(max(a.id), 0), coalesce(max(a.id), 0) from jornadas.aviso a where a.jornada_id = j.id) where x.id = new.id;
  if j.estado <> 'terminada' then perform jornadas.avisa(j, 'entra', new.nombre || ' se une a la mesa', new.id); end if;
  return null;
end $$;
drop trigger if exists al_entrar on jornadas.comensal;
create trigger al_entrar after insert or update of cuenta_id on jornadas.comensal for each row execute function jornadas.al_entrar();
-- quien se unió antes de existir «aviso_desde»
update jornadas.comensal c set aviso_desde = a.id from (select x.de, max(x.id) id from jornadas.aviso x where x.tipo = 'entra' group by x.de) a where a.de = c.id and c.aviso_desde = 0;

-- El push del recuerdo ya lo manda jg_recuerdo: aquí solo se apunta en la campanita
create or replace function jornadas.al_recordar() returns trigger language plpgsql set search_path = '' as $$
begin
  insert into jornadas.aviso (jornada_id, tipo, texto, de) select new.id, 'recuerdo', 'Ya está listo el recuerdo de la jornada', c.id from jornadas.comensal c where c.jornada_id = new.id and c.anfitrion;
  return null;
end $$;
drop trigger if exists al_recordar on jornadas.jornada;
create trigger al_recordar after update of fin on jornadas.jornada for each row when (new.fin = 'recuerdo' and old.fin <> 'recuerdo') execute function jornadas.al_recordar();

revoke all on function jornadas.avisa(jornadas.jornada, text, text, uuid, uuid, uuid), jornadas.avisos_de(jornadas.jornada, jornadas.comensal),
  jornadas.al_entrar(), jornadas.al_recordar(), jornadas.al_pedir(), jornadas.al_traer() from public, anon, authenticated;

create or replace function public.jg_accion(codigo text, token text, accion text, datos jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  j jornadas.jornada; yo jornadas.comensal; p jornadas.plato; c jornadas.comensal;
  s text; f uuid; k int; ids uuid[]; pet text;
begin
  -- el bloqueo de fila pone en fila las acciones de una misma jornada
  select * into j from jornadas.jornada x where x.codigo = lower(jg_accion.codigo) for update;
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  yo := jornadas.quien(j.id, token);
  if yo.id is null then perform jornadas.falla('Tu móvil ya no está vinculado a esta jornada.'); end if;

  if accion in ('ajustes','comensal_nuevo','comensal_quitar','comensal_liberar','peticion_responder','cerrar',
                'reabrir','ordenar','carta','playlist','empezar','servir','abrir_votos','cerrar_votos','terminar')
     and not yo.anfitrion then
    perform jornadas.falla('Eso solo puede hacerlo el anfitrión.');
  end if;

  case accion
  -- ── platos y aportes ──
  when 'plato_guardar' then
    if j.estado <> 'abierta' then perform jornadas.falla('El menú ya está cerrado.'); end if;
    pet := jornadas.limpio(datos->>'peticion');
    if jornadas.limpio(datos->>'titulo') is null then perform jornadas.falla('Tu plato necesita un nombre.'); end if;
    if datos->>'id' is not null then
      select * into p from jornadas.plato x where x.id = (datos->>'id')::uuid and x.jornada_id = j.id and x.comensal_id = yo.id;
      if p.id is null then perform jornadas.falla('Ese plato no es tuyo.'); end if;
      update jornadas.plato x set tipo = datos->>'tipo', titulo = jornadas.limpio(datos->>'titulo'),
        como_comer = jornadas.limpio(datos->>'como_comer'), categoria = coalesce(datos->>'categoria','otro'),
        cancion = nullif(datos->'cancion', 'null'), peticion = pet,
        peticion_estado = case when pet is null then null when pet = x.peticion then x.peticion_estado else 'pendiente' end,
        peticion_respuesta = case when pet = x.peticion then x.peticion_respuesta end
      where x.id = p.id;
    else
      select count(*) into k from jornadas.plato x where x.comensal_id = yo.id;
      if j.un_plato and k >= 1 then perform jornadas.falla('En esta jornada cada comensal trae un solo plato.'); end if;
      if k >= 10 then perform jornadas.falla('¡Diez platos ya son un banquete!'); end if;
      insert into jornadas.plato (jornada_id, comensal_id, tipo, titulo, como_comer, categoria, cancion, peticion, peticion_estado)
      values (j.id, yo.id, datos->>'tipo', jornadas.limpio(datos->>'titulo'), jornadas.limpio(datos->>'como_comer'),
        coalesce(datos->>'categoria','otro'), nullif(datos->'cancion','null'), pet, case when pet is not null then 'pendiente' end)
      returning * into p;
    end if;
    -- foto: ausente = no tocar · null = quitar · texto = cambiar
    if datos ? 'foto' then
      delete from jornadas.foto x where x.plato_id = p.id;
      f := null;
      if datos->>'foto' is not null then
        insert into jornadas.foto (plato_id, datos) values (p.id, datos->>'foto') returning id into f;
      end if;
      update jornadas.plato x set foto_id = f where x.id = p.id;
    end if;

  when 'plato_borrar' then
    if j.estado <> 'abierta' then perform jornadas.falla('El menú ya está cerrado.'); end if;
    delete from jornadas.plato x where x.id = (datos->>'id')::uuid and x.jornada_id = j.id and x.comensal_id = yo.id;

  when 'aporte_nuevo' then
    if j.estado = 'terminada' then perform jornadas.falla('La jornada ya ha terminado.'); end if;
    if jornadas.limpio(datos->>'texto') is null then perform jornadas.falla('Escribe qué traes.'); end if;
    if (select count(*) from jornadas.aporte x where x.comensal_id = yo.id) >= 20 then perform jornadas.falla('¡Ya traes media bodega!'); end if;
    insert into jornadas.aporte (jornada_id, comensal_id, texto) values (j.id, yo.id, jornadas.limpio(datos->>'texto'));

  when 'aporte_borrar' then
    delete from jornadas.aporte x where x.id = (datos->>'id')::uuid and x.jornada_id = j.id and (x.comensal_id = yo.id or yo.anfitrion);

  when 'peticion_responder' then
    update jornadas.plato x set peticion_estado = case when (datos->>'ok')::boolean then 'ok' else 'problema' end,
      peticion_respuesta = jornadas.limpio(datos->>'respuesta')
     where x.id = (datos->>'id')::uuid and x.jornada_id = j.id and x.peticion is not null;
    if not (datos->>'ok')::boolean and jornadas.limpio(datos->>'respuesta') is null then
      perform jornadas.falla('Cuéntale cuál es el problema.');
    end if;

  -- ── configuración ──
  when 'ajustes' then
    if j.estado in ('directo','terminada') then perform jornadas.falla('La jornada ya ha empezado.'); end if;
    update jornadas.jornada x set nombre = coalesce(jornadas.limpio(datos->>'nombre'), x.nombre),
      fecha = coalesce(nullif(datos->>'fecha','')::timestamptz, x.fecha),
      lugar = case when datos ? 'lugar' then jornadas.limpio(datos->>'lugar') else x.lugar end,
      mapa = case when datos ? 'mapa' then jornadas.limpio(datos->>'mapa') else x.mapa end,
      autoria = coalesce(datos->>'autoria', x.autoria),
      votaciones = coalesce((datos->>'votaciones')::boolean, x.votaciones),
      votos_anonimos = coalesce((datos->>'votos_anonimos')::boolean, x.votos_anonimos),
      un_plato = coalesce((datos->>'un_plato')::boolean, x.un_plato),
      orden_modo = coalesce(datos->>'orden_modo', x.orden_modo) where x.id = j.id;

  when 'comensal_nuevo' then
    s := jornadas.limpio(datos->>'nombre');
    if s is null then perform jornadas.falla('Escribe un nombre.'); end if;
    select count(*) into k from jornadas.comensal x where x.jornada_id = j.id;
    if k >= 41 then perform jornadas.falla('La mesa está llena.'); end if;
    if exists (select 1 from jornadas.comensal x where x.jornada_id = j.id and lower(x.nombre) = lower(s)) then
      perform jornadas.falla('Ya hay alguien con ese nombre.');
    end if;
    insert into jornadas.comensal (jornada_id, nombre, color) values (j.id, s, k % 8);

  when 'comensal_quitar' then
    if j.estado <> 'abierta' then perform jornadas.falla('El menú ya está cerrado.'); end if;
    delete from jornadas.comensal x where x.id = (datos->>'id')::uuid and x.jornada_id = j.id and not x.anfitrion;

  when 'comensal_liberar' then
    update jornadas.comensal x set token_hash = null, cuenta_id = null where x.id = (datos->>'id')::uuid and x.jornada_id = j.id and not x.anfitrion;

  -- ── menú ──
  when 'cerrar', 'ordenar' then
    if j.estado not in ('abierta','cerrada') then perform jornadas.falla('La jornada ya ha empezado.'); end if;
    select array_agg(x::uuid order by o) into ids from jsonb_array_elements_text(datos->'orden') with ordinality t(x, o);
    select count(*) into k from jornadas.plato x where x.jornada_id = j.id;
    if k = 0 then perform jornadas.falla('Todavía no hay platos.'); end if;
    if k <> coalesce(cardinality(ids), 0) or k <> (select count(distinct x.id) from jornadas.plato x where x.jornada_id = j.id and x.id = any(ids)) then
      perform jornadas.falla('Alguien acaba de cambiar los platos. Vuelve a intentarlo.');
    end if;
    update jornadas.plato x set orden = array_position(ids, x.id) where x.jornada_id = j.id;
    update jornadas.jornada x set estado = 'cerrada' where x.id = j.id;

  when 'reabrir' then
    if j.estado <> 'cerrada' then perform jornadas.falla('Ya no se puede reabrir.'); end if;
    update jornadas.plato x set orden = null where x.jornada_id = j.id;
    update jornadas.jornada x set estado = 'abierta' where x.id = j.id;

  when 'carta' then
    update jornadas.jornada x set plantilla = coalesce(datos->>'plantilla', x.plantilla),
      formato = coalesce(datos->>'formato', x.formato) where x.id = j.id;

  when 'playlist' then
    s := datos->>'url';
    if s !~ '^https://open\.spotify\.com/playlist/[A-Za-z0-9]+$' then perform jornadas.falla('Esa lista no parece de Spotify.'); end if;
    update jornadas.jornada x set playlist = s where x.id = j.id;

  -- ── directo ──
  when 'empezar' then
    if j.estado <> 'cerrada' then perform jornadas.falla('Primero cierra el menú.'); end if;
    update jornadas.jornada x set estado = 'directo', plato_actual = null, votando = false where x.id = j.id;

  when 'servir' then
    if j.estado <> 'directo' then perform jornadas.falla('La jornada no está en directo.'); end if;
    select * into p from jornadas.plato x where x.id = (datos->>'id')::uuid and x.jornada_id = j.id;
    if p.id is null then perform jornadas.falla('Ese plato no está en el menú.'); end if;
    update jornadas.plato x set servido = coalesce(x.servido, now()) where x.id = p.id;
    update jornadas.jornada x set plato_actual = p.id, votando = false where x.id = j.id;

  when 'abrir_votos' then
    if j.estado <> 'directo' or j.plato_actual is null or not j.votaciones then perform jornadas.falla('Ahora no se puede votar.'); end if;
    update jornadas.jornada x set votando = true where x.id = j.id;

  when 'cerrar_votos' then
    update jornadas.jornada x set votando = false where x.id = j.id;

  when 'votar' then
    if j.estado <> 'directo' or not j.votando or j.plato_actual is distinct from (datos->>'id')::uuid then
      perform jornadas.falla('La votación de este plato está cerrada.');
    end if;
    select * into p from jornadas.plato x where x.id = j.plato_actual;
    if p.comensal_id = yo.id then perform jornadas.falla('No vale votarse a uno mismo.'); end if;
    insert into jornadas.voto (plato_id, comensal_id, estrellas) values (p.id, yo.id, (datos->>'estrellas')::smallint)
    on conflict (plato_id, comensal_id) do update set estrellas = excluded.estrellas;

  when 'terminar' then
    if j.estado <> 'directo' then perform jornadas.falla('La jornada no está en directo.'); end if;
    update jornadas.jornada x set estado = 'terminada', votando = false, plato_actual = null where x.id = j.id;

  when 'baja' then -- un invitado avisa de que no va: se retira lo que traía y deja la mesa
    if yo.anfitrion then perform jornadas.falla('El anfitrión no puede causar baja.'); end if;
    if j.estado not in ('abierta', 'cerrada') then perform jornadas.falla('La jornada ya ha empezado.'); end if;
    s := jornadas.limpio(datos->>'motivo');
    if s is null then perform jornadas.falla('Cuenta a la mesa por qué no puedes ir.'); end if;
    perform jornadas.avisa(j, 'baja', yo.nombre || ' causa baja: ' || left(s, 200), yo.id);
    delete from jornadas.comensal x where x.id = yo.id;
    update jornadas.jornada x set rev = x.rev + 1, -- un menú cerrado que se queda sin platos se vuelve a abrir
      estado = case when exists (select 1 from jornadas.plato y where y.jornada_id = j.id) then x.estado else 'abierta' end where x.id = j.id;
    return jsonb_build_object('borrada', true);

  when 'avisos_vistos' then -- solo cambia lo mío: no hace falta que los demás vuelvan a pedir la mesa
    update jornadas.comensal x set aviso_visto = greatest(x.aviso_visto, (datos->>'id')::bigint) where x.id = yo.id returning * into yo;
    return jornadas.vista(j, yo);

  when 'borrar' then
    -- Una vez empezada, cada persona la quita solo de su lista. Se borra del todo cuando ya no la conserva nadie.
    if j.estado in ('directo', 'terminada') then
      if j.estado = 'directo' and not yo.anfitrion then perform jornadas.falla('Podrás quitarla cuando termine.'); end if;
      update jornadas.comensal x set quitada = true where x.id = yo.id;
      if exists (select 1 from jornadas.comensal x where x.jornada_id = j.id and not x.quitada and (x.cuenta_id is not null or x.token_hash is not null)) then
        if yo.anfitrion then -- ya no hay quien abra los pasos que falten: los demás pasan al recuerdo
          update jornadas.jornada x set estado = 'terminada', votando = false, plato_actual = null, fin = 'recuerdo', rev = x.rev + 1 where x.id = j.id and (x.estado, x.fin) is distinct from ('terminada', 'recuerdo');
        end if;
        return jsonb_build_object('borrada', true);
      end if;
    elsif not yo.anfitrion then perform jornadas.falla('Eso solo puede hacerlo el anfitrión.');
    end if;
    delete from jornadas.jornada x where x.id = j.id;
    return jsonb_build_object('borrada', true);

  else perform jornadas.falla('Acción desconocida.');
  end case;

  update jornadas.jornada x set rev = x.rev + 1 where x.id = j.id returning * into j;
  return jornadas.vista(j, yo);
end $$;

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
    where j.estado in ('abierta', 'cerrada') and j.fecha > now() and j.fecha <= now() + interval '3 days' and not c.bloqueada
      and exists (select 1 from jornadas.suscripcion s where s.cuenta_id = m.cuenta_id)
  loop
    cuando := case r.dias when 0 then 'Hoy' when 1 then 'Mañana' when 2 then 'Pasado mañana' else 'En tres días' end;
    if r.fecha <= now() + interval '4 hours' then
      t := 'horas'; txt := cuando || ' a las ' || r.hora || '. ' || case when r.sin_plato then '¡Aún falta tu plato!' else 'Ve preparando el apetito.' end;
    elsif r.fecha <= now() + interval '24 hours' and (r.dias = 1 or r.sin_plato) then
      t := 'dia'; txt := cuando || ' a las ' || r.hora || '. ' || case when r.sin_plato then 'Todavía no has apuntado tu plato ni su canción.' else 'Tu plato ya está apuntado.' end;
      if not r.sin_plato and not exists (select 1 from jornadas.plato p where p.comensal_id = r.id) then txt := cuando || ' a las ' || r.hora || '. ¡Te esperan a la mesa!'; end if;
    elsif r.fecha > now() + interval '24 hours' and r.sin_plato and r.creada < now() - interval '6 hours' then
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

notify pgrst, 'reload schema';
commit;
