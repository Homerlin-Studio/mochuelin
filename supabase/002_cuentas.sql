-- MOCHUELÍN · 002 · Cuentas, notificaciones y administración
-- Se ejecuta después de 001. No toca nada fuera del esquema «jornadas» y las funciones public.jg_*.
-- Antes de ejecutarlo, cambia CORREO_ADMIN (está una sola vez, al final) por el correo de quien administra.
begin;

create table jornadas.cuenta (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and char_length(email) <= 200),
  nombre text not null check (char_length(nombre) between 1 and 30),
  clave text, -- bcrypt; vacía si solo entra con Google
  admin boolean not null default false,
  bloqueada boolean not null default false,
  creada timestamptz not null default now(),
  vista timestamptz not null default now()
);
create table jornadas.sesion (
  hash bytea primary key,
  cuenta_id uuid not null references jornadas.cuenta(id) on delete cascade,
  creada timestamptz not null default now()
);
create index sesion_cuenta on jornadas.sesion (cuenta_id);
create table jornadas.codigo (
  id bigint generated always as identity primary key,
  email text not null, ip text, hash bytea not null,
  tipo text not null check (tipo in ('alta', 'clave')), clave text, nombre text,
  intentos smallint not null default 0, usado boolean not null default false,
  creado timestamptz not null default now()
);
create table jornadas.fallo (
  id bigint generated always as identity primary key,
  email text not null, ip text, creado timestamptz not null default now()
);
create index fallo_email on jornadas.fallo (email, creado);
create index fallo_ip on jornadas.fallo (ip, creado);
create index codigo_email on jornadas.codigo (email, creado);
create index codigo_creado on jornadas.codigo (creado);
-- Un móvil que recibe notificaciones. Solo se admiten los servicios de los navegadores.
create table jornadas.suscripcion (
  endpoint text primary key check (char_length(endpoint) < 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  cuenta_id uuid not null references jornadas.cuenta(id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 80 and 100),
  auth text not null check (char_length(auth) between 16 and 40),
  creada timestamptz not null default now()
);
create index suscripcion_cuenta on jornadas.suscripcion (cuenta_id);
create table jornadas.mensaje (
  id bigint generated always as identity primary key,
  titulo text not null check (char_length(titulo) between 1 and 60),
  texto text not null check (char_length(texto) between 1 and 180),
  destino text not null, moviles int not null, creado timestamptz not null default now()
);
create table jornadas.cola (
  id bigint generated always as identity primary key,
  cuenta_id uuid not null references jornadas.cuenta(id) on delete cascade,
  titulo text not null, texto text not null, ruta text not null, creado timestamptz not null default now()
);
create table jornadas.ajuste (clave text primary key, valor text not null);

alter table jornadas.comensal add column cuenta_id uuid references jornadas.cuenta(id) on delete set null;
create unique index comensal_cuenta on jornadas.comensal (jornada_id, cuenta_id);
create index comensal_de_cuenta on jornadas.comensal (cuenta_id);
-- Recordatorios ya enviados. Si cambia la fecha de la jornada, vuelven a contar.
create table jornadas.recordatorio (
  comensal_id uuid not null references jornadas.comensal(id) on delete cascade,
  tipo text not null, fecha timestamptz not null, enviado timestamptz not null default now(),
  primary key (comensal_id, tipo, fecha)
);

alter table jornadas.cuenta       enable row level security;
alter table jornadas.sesion       enable row level security;
alter table jornadas.codigo       enable row level security;
alter table jornadas.fallo        enable row level security;
alter table jornadas.suscripcion  enable row level security;
alter table jornadas.mensaje      enable row level security;
alter table jornadas.cola         enable row level security;
alter table jornadas.ajuste       enable row level security;
alter table jornadas.recordatorio enable row level security;

-- ───────────── quién es quién ─────────────
create function jornadas.cuenta_de(sesion text) returns jornadas.cuenta language sql stable set search_path = '' as $$
  select c.* from jornadas.sesion s join jornadas.cuenta c on c.id = s.cuenta_id
   where s.hash = jornadas.hash(sesion) and not c.bloqueada and s.creada > now() - interval '1 year'
$$;
-- «token» es la sesión de la cuenta o, en jornadas antiguas, la llave que guardó el móvil.
create function jornadas.quien(jornada uuid, token text) returns jornadas.comensal language sql stable set search_path = '' as $$
  select c.* from jornadas.comensal c where c.jornada_id = jornada
    and (c.token_hash = jornadas.hash(token) or c.cuenta_id = (jornadas.cuenta_de(token)).id) order by c.anfitrion desc limit 1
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
        'id', c.id, 'nombre', c.nombre, 'anfitrion', c.anfitrion, 'color', c.color,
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

drop function public.jg_crear(jsonb);
create or replace function public.jg_crear(datos jsonb, sesion text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal; yo_c jornadas.cuenta := jornadas.cuenta_de(sesion); n text; i int := 1;
begin
  if yo_c.id is null then perform jornadas.falla('Entra con tu cuenta para montar una jornada.'); end if;
  if (select count(*) from jornadas.comensal c join jornadas.jornada x on x.id = c.jornada_id where c.cuenta_id = yo_c.id and c.anfitrion and x.creada > now() - interval '1 day') >= 15 then
    perform jornadas.falla('Hoy ya has montado muchas jornadas. Prueba mañana.');
  end if;
  -- freno para proteger la base de datos compartida
  if (select count(*) from jornadas.jornada where creada > now() - interval '1 day') >= 150 then
    perform jornadas.falla('Hoy se han creado demasiadas jornadas. Prueba mañana.');
  end if;
  if jornadas.limpio(datos->>'nombre') is null then perform jornadas.falla('Ponle nombre a la jornada.'); end if;
  if nullif(datos->>'fecha','') is null then perform jornadas.falla('Pon el día y la hora.'); end if;
  if jornadas.limpio(datos->>'anfitrion') is null then perform jornadas.falla('Falta tu nombre.'); end if;
  if jsonb_typeof(coalesce(datos->'comensales', '[]')) <> 'array' or jsonb_array_length(coalesce(datos->'comensales', '[]')) > 40 then
    perform jornadas.falla('Como mucho 40 comensales.');
  end if;
  insert into jornadas.jornada (codigo, nombre, fecha, lugar, mapa, autoria, votaciones, votos_anonimos, un_plato, orden_modo)
  values (jornadas.nuevo_codigo(), jornadas.limpio(datos->>'nombre'), nullif(datos->>'fecha','')::timestamptz,
    jornadas.limpio(datos->>'lugar'), jornadas.limpio(datos->>'mapa'), coalesce(datos->>'autoria','nombre'),
    coalesce((datos->>'votaciones')::boolean, true), coalesce((datos->>'votos_anonimos')::boolean, true),
    coalesce((datos->>'un_plato')::boolean, false), coalesce(datos->>'orden_modo','sistema'))
  returning * into j;
  insert into jornadas.comensal (jornada_id, nombre, anfitrion, color, cuenta_id)
  values (j.id, jornadas.limpio(datos->>'anfitrion'), true, 0, yo_c.id) returning * into yo;
  for n in select jornadas.limpio(x) from jsonb_array_elements_text(coalesce(datos->'comensales', '[]')) x loop
    if n is not null then
      insert into jornadas.comensal (jornada_id, nombre, color, creado)
      values (j.id, n, i % 8, now() + i * interval '1 millisecond')
      on conflict (jornada_id, lower(nombre)) do nothing;
      i := i + 1;
    end if;
  end loop;
  return jsonb_build_object('codigo', j.codigo, 'jornada', jornadas.vista(j, yo));
end $$;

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
        'id', c.id, 'nombre', c.nombre, 'anfitrion', c.anfitrion, 'color', c.color, 'vinculado', c.token_hash is not null or c.cuenta_id is not null)
        order by c.anfitrion desc, c.creado, c.nombre) from jornadas.comensal c where c.jornada_id = j.id));
  end if;
  if rev = j.rev then return null; end if;
  return jornadas.vista(j, yo);
end $$;

drop function public.jg_entrar(text, uuid, text);
create or replace function public.jg_entrar(codigo text, comensal uuid default null, nombre text default null, sesion text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal; yo_c jornadas.cuenta := jornadas.cuenta_de(sesion); n int;
begin
  if yo_c.id is null then perform jornadas.falla('Entra con tu cuenta para sentarte a la mesa.'); end if;
  select * into j from jornadas.jornada x where x.codigo = lower(jg_entrar.codigo) for update;
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  select * into yo from jornadas.comensal c where c.jornada_id = j.id and c.cuenta_id = yo_c.id;
  if yo.id is not null then return jsonb_build_object('codigo', j.codigo, 'jornada', jornadas.vista(j, yo)); end if;
  if comensal is not null then
    update jornadas.comensal c set cuenta_id = yo_c.id
     where c.id = jg_entrar.comensal and c.jornada_id = j.id and c.token_hash is null and c.cuenta_id is null returning * into yo;
    if yo.id is null then
      perform jornadas.falla('Ese nombre ya lo ha cogido alguien. Si eres tú, pide al anfitrión que lo libere.');
    end if;
  else
    if jornadas.limpio(nombre) is null then perform jornadas.falla('Escribe tu nombre.'); end if;
    select count(*) into n from jornadas.comensal c where c.jornada_id = j.id;
    if n >= 41 then perform jornadas.falla('La mesa está llena.'); end if;
    if exists (select 1 from jornadas.comensal c where c.jornada_id = j.id and lower(c.nombre) = lower(jornadas.limpio(jg_entrar.nombre))) then
      perform jornadas.falla('Ya hay alguien con ese nombre. Elígelo en la lista o añade tu apellido.');
    end if;
    insert into jornadas.comensal (jornada_id, nombre, color, cuenta_id)
    values (j.id, jornadas.limpio(nombre), n % 8, yo_c.id) returning * into yo;
  end if;
  update jornadas.jornada x set rev = x.rev + 1 where x.id = j.id returning * into j;
  return jsonb_build_object('codigo', j.codigo, 'jornada', jornadas.vista(j, yo));
end $$;

create or replace function public.jg_foto(codigo text, token text, foto uuid) returns text
language sql stable security definer set search_path = '' as $$
  select f.datos from jornadas.foto f
    join jornadas.plato p on p.id = f.plato_id
    join jornadas.jornada j on j.id = p.jornada_id
   where f.id = jg_foto.foto and j.codigo = lower(jg_foto.codigo) and (jornadas.quien(j.id, jg_foto.token)).id is not null
$$;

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
                'reabrir','ordenar','carta','playlist','empezar','servir','abrir_votos','cerrar_votos','terminar','borrar')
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

  when 'borrar' then
    delete from jornadas.jornada x where x.id = j.id;
    return jsonb_build_object('borrada', true);

  else perform jornadas.falla('Acción desconocida.');
  end case;

  update jornadas.jornada x set rev = x.rev + 1 where x.id = j.id returning * into j;
  return jornadas.vista(j, yo);
end $$;

-- ───────────── mi cuenta ─────────────
create function jornadas.borrar_cuenta(c uuid) returns void language plpgsql set search_path = '' as $$
begin
  delete from jornadas.jornada j using jornadas.comensal x where x.jornada_id = j.id and x.cuenta_id = c and x.anfitrion;
  -- si justo se está sirviendo su plato, la mesa vuelve a esperar
  update jornadas.jornada j set plato_actual = null, votando = false from jornadas.plato p join jornadas.comensal x on x.id = p.comensal_id
   where j.plato_actual = p.id and x.cuenta_id = c;
  update jornadas.jornada j set rev = j.rev + 1 from jornadas.comensal x where x.jornada_id = j.id and x.cuenta_id = c;
  delete from jornadas.comensal x where x.cuenta_id = c;
  delete from jornadas.fallo f using jornadas.cuenta y where y.id = c and f.email = y.email;
  delete from jornadas.codigo k using jornadas.cuenta y where y.id = c and k.email = y.email;
  delete from jornadas.cuenta y where y.id = c;
end $$;

create function public.jg_yo(sesion text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion);
begin
  if c.id is null then return null; end if;
  if c.vista < now() - interval '10 minutes' then update jornadas.cuenta x set vista = now() where x.id = c.id; end if;
  return jsonb_build_object('email', c.email, 'nombre', c.nombre, 'admin', c.admin,
    'jornadas', (select coalesce(jsonb_agg(jsonb_build_object('codigo', j.codigo, 'nombre', j.nombre, 'fecha', j.fecha,
        'estado', j.estado, 'anfitrion', m.anfitrion) order by j.fecha desc nulls last), '[]')
      from jornadas.comensal m join jornadas.jornada j on j.id = m.jornada_id where m.cuenta_id = c.id));
end $$;

create function public.jg_cuenta(sesion text, accion text, datos jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion);
begin
  if c.id is null then perform jornadas.falla('Vuelve a entrar con tu cuenta.'); end if;
  case accion
  when 'nombre' then
    if jornadas.limpio(datos->>'nombre') is null then perform jornadas.falla('Escribe tu nombre.'); end if;
    update jornadas.cuenta x set nombre = left(jornadas.limpio(datos->>'nombre'), 30) where x.id = c.id;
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

-- ───────────── administración ─────────────
create function public.jg_admin(sesion text, accion text, datos jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion); o jornadas.cuenta; q text;
begin
  if c.id is null or not c.admin then perform jornadas.falla('Solo para la administración.'); end if;
  case accion
  when 'panel' then
    return jsonb_build_object(
      'cuentas', (select count(*) from jornadas.cuenta), 'nuevas', (select count(*) from jornadas.cuenta x where x.creada > now() - interval '7 days'),
      'activas', (select count(*) from jornadas.cuenta x where x.vista > now() - interval '30 days'),
      'con_avisos', (select count(distinct s.cuenta_id) from jornadas.suscripcion s),
      'jornadas', (select count(*) from jornadas.jornada), 'proximas', (select count(*) from jornadas.jornada j where j.fecha > now() and j.estado <> 'terminada'),
      'correos_hoy', (select count(*) from jornadas.codigo k where k.creado > now() - interval '1 day'),
      'mensajes', (select coalesce(jsonb_agg(to_jsonb(m) order by m.id desc), '[]') from (select * from jornadas.mensaje order by id desc limit 15) m));
  when 'usuarios' then
    q := '%' || replace(replace(lower(coalesce(jornadas.limpio(datos->>'q'), '')), '%', ''), '_', '\_') || '%';
    return jsonb_build_object('total', (select count(*) from jornadas.cuenta x where x.email like q or lower(x.nombre) like q),
      'lista', (select coalesce(jsonb_agg(to_jsonb(u) order by u.creada desc, u.id), '[]') from (
        select x.id, x.email, x.nombre, x.admin, x.bloqueada, x.creada, x.vista,
          (select count(*) from jornadas.comensal m where m.cuenta_id = x.id and m.anfitrion) anfitrion,
          (select count(*) from jornadas.comensal m where m.cuenta_id = x.id and not m.anfitrion) invitado,
          (select count(*) from jornadas.suscripcion s where s.cuenta_id = x.id) moviles
        from jornadas.cuenta x where x.email like q or lower(x.nombre) like q
        order by x.creada desc, x.id limit 50 offset greatest(0, coalesce((datos->>'desde')::int, 0))) u));
  when 'bloquear', 'desbloquear', 'borrar' then
    select * into o from jornadas.cuenta x where x.id = (datos->>'id')::uuid;
    if o.id is null then perform jornadas.falla('Esa cuenta ya no existe.'); end if;
    if o.admin then perform jornadas.falla('La cuenta de administración no se puede tocar.'); end if;
    if accion = 'borrar' then perform jornadas.borrar_cuenta(o.id);
    else
      update jornadas.cuenta x set bloqueada = (accion = 'bloquear') where x.id = o.id;
      if accion = 'bloquear' then delete from jornadas.sesion s where s.cuenta_id = o.id; end if;
    end if;
  else perform jornadas.falla('Acción desconocida.');
  end case;
  return jsonb_build_object('ok', true);
end $$;

-- ───────────── solo para la función jg-cuenta (service_role) ─────────────
-- La contraseña llega ya resumida (SHA-256) desde la función y aquí se guarda con bcrypt: nunca está en claro en la base de datos.
create function jornadas.cifra(clave text) returns text language sql volatile set search_path = '' as
$$ select extensions.crypt(clave, extensions.gen_salt('bf', 10)) $$;
create function jornadas.abre_sesion(c jornadas.cuenta) returns jsonb language plpgsql set search_path = '' as $$
declare tok text := jornadas.nuevo_token();
begin
  if c.bloqueada then return '{"error":"bloqueada"}'; end if;
  insert into jornadas.sesion (hash, cuenta_id) values (jornadas.hash(tok), c.id);
  update jornadas.cuenta x set vista = now() where x.id = c.id;
  delete from jornadas.sesion s where s.creada < now() - interval '1 year';
  return jsonb_build_object('sesion', tok);
end $$;

-- Correo de confirmación: tipo «alta» (cuenta nueva) o «clave» (contraseña olvidada).
-- Uno por minuto y cinco por hora por correo, y veinte por hora por IP.
create function public.jg_srv_codigo(correo text, ip text, tipo text, clave text default null, nombre text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text; c jornadas.cuenta;
begin
  perform pg_advisory_xact_lock(7203001);
  delete from jornadas.codigo x where x.creado < now() - interval '2 days';
  select * into c from jornadas.cuenta x where x.email = correo;
  if c.bloqueada then return '{"error":"bloqueada"}'; end if;
  if tipo = 'alta' and c.id is not null then return '{"error":"existe"}'; end if;
  if tipo = 'alta' and (clave is null or jornadas.limpio(nombre) is null) then return '{"error":"nombre"}'; end if;
  if tipo = 'clave' and c.id is null then return '{"error":"no_existe"}'; end if;
  if exists (select 1 from jornadas.codigo x where x.email = correo and x.creado > now() - interval '1 minute') then return '{"error":"espera"}'; end if;
  if (select count(*) from jornadas.codigo x where x.email = correo and x.creado > now() - interval '1 hour') >= 5
     or (select count(*) from jornadas.codigo x where x.ip = jg_srv_codigo.ip and x.creado > now() - interval '1 hour') >= 20 then return '{"error":"muchos"}'; end if;
  k := lpad((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 1000000)::text, 6, '0');
  update jornadas.codigo x set usado = true, clave = null where x.email = correo;
  insert into jornadas.codigo (email, ip, hash, tipo, clave, nombre)
  values (correo, jg_srv_codigo.ip, jornadas.hash(correo || ':' || k), jg_srv_codigo.tipo,
    case when jg_srv_codigo.tipo = 'alta' then jornadas.cifra(jg_srv_codigo.clave) end, left(jornadas.limpio(jg_srv_codigo.nombre), 30));
  return jsonb_build_object('codigo', k);
end $$;

-- Comprueba el código. En «alta» crea la cuenta; en «clave» pone la contraseña nueva y cierra las demás sesiones.
create function public.jg_srv_confirmar(correo text, codigo text, clave text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k jornadas.codigo; c jornadas.cuenta;
begin
  select * into k from jornadas.codigo x where x.email = correo and not x.usado and x.creado > now() - interval '30 minutes' order by x.id desc limit 1 for update;
  if k.id is null or k.intentos >= 5 then return '{"error":"caducado"}'; end if;
  if k.hash <> jornadas.hash(correo || ':' || coalesce(jg_srv_confirmar.codigo, '')) then
    update jornadas.codigo x set intentos = x.intentos + 1 where x.id = k.id; return '{"error":"codigo"}';
  end if;
  if k.tipo = 'clave' and jg_srv_confirmar.clave is null then return '{"error":"clave"}'; end if;
  update jornadas.codigo x set usado = true, clave = null where x.id = k.id;
  if k.tipo = 'alta' then
    insert into jornadas.cuenta (email, nombre, clave, admin)
    values (correo, k.nombre, k.clave, correo = (select a.valor from jornadas.ajuste a where a.clave = 'admin'))
    on conflict (email) do nothing returning * into c;
    if c.id is null then return '{"error":"existe"}'; end if;
  else
    update jornadas.cuenta x set clave = jornadas.cifra(jg_srv_confirmar.clave) where x.email = correo returning * into c;
    if c.id is null then return '{"error":"no_existe"}'; end if;
    delete from jornadas.sesion s where s.cuenta_id = c.id;
    delete from jornadas.fallo f where f.email = correo;
  end if;
  return jornadas.abre_sesion(c);
end $$;

-- Entrar con contraseña. Diez fallos por correo o cincuenta por IP cada 15 minutos.
create function public.jg_srv_clave(correo text, clave text, ip text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta;
begin
  delete from jornadas.fallo f where f.creado < now() - interval '1 day';
  if (select count(*) from jornadas.fallo f where f.email = correo and f.creado > now() - interval '15 minutes') >= 10
     or (select count(*) from jornadas.fallo f where f.ip = jg_srv_clave.ip and f.creado > now() - interval '15 minutes') >= 50 then return '{"error":"fallos"}'; end if;
  select * into c from jornadas.cuenta x where x.email = correo;
  if c.id is null then
    insert into jornadas.fallo (email, ip) values (correo, jg_srv_clave.ip); return '{"error":"no_existe"}';
  end if;
  if c.clave is null then return '{"error":"sin_clave"}'; end if;
  if extensions.crypt(jg_srv_clave.clave, c.clave) <> c.clave then
    insert into jornadas.fallo (email, ip) values (correo, jg_srv_clave.ip); return '{"error":"mal"}';
  end if;
  delete from jornadas.fallo f where f.email = correo;
  return jornadas.abre_sesion(c);
end $$;

-- Google ya ha confirmado el correo: entra o crea la cuenta.
create function public.jg_srv_google(correo text, nombre text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta;
begin
  insert into jornadas.cuenta (email, nombre, admin)
  values (correo, left(coalesce(jornadas.limpio(jg_srv_google.nombre), split_part(correo, '@', 1)), 30),
    correo = (select a.valor from jornadas.ajuste a where a.clave = 'admin'))
  on conflict (email) do update set vista = now() returning * into c;
  return jornadas.abre_sesion(c);
end $$;

-- Lee un ajuste interno; si no existe y se da un valor, lo guarda.
create function public.jg_srv_ajuste(nombre text, inicial text default null) returns text language plpgsql security definer set search_path = '' as $$
begin
  if inicial is not null then insert into jornadas.ajuste values (nombre, inicial) on conflict do nothing; end if;
  return (select a.valor from jornadas.ajuste a where a.clave = nombre);
end $$;

create function jornadas.moviles(c uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]') from jornadas.suscripcion s where s.cuenta_id = c
$$;

-- Recordatorios que tocan ahora. Los marca como enviados al devolverlos. De 9 a 22 h, hora de Madrid.
create function public.jg_srv_recordatorios() returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; salida jsonb := '[]'; t text; txt text; cuando text;
begin
  perform pg_advisory_xact_lock(7203002);
  if extract(hour from now() at time zone 'Europe/Madrid') not between 9 and 21 then return salida; end if;
  for r in
    select m.id, m.cuenta_id, j.creada, j.codigo, j.nombre, j.fecha, j.estado = 'abierta' and not exists (select 1 from jornadas.plato p where p.comensal_id = m.id) sin_plato,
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
      salida := salida || jsonb_build_array(jsonb_build_object('titulo', r.nombre, 'texto', txt, 'ruta', 'j/' || r.codigo, 'moviles', jornadas.moviles(r.cuenta_id)));
    end if;
  end loop;
  return salida;
end $$;

-- Peticiones: avisa al anfitrión cuando alguien le pide algo y a quien lo pidió cuando le responde.
create function jornadas.llama(accion text) returns void language plpgsql set search_path = '' as $$
begin
  perform net.http_post(url := 'https://axonmfixbleeriudnycl.supabase.co/functions/v1/jg-cuenta',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select a.valor from jornadas.ajuste a where a.clave = 'cron')),
    body := jsonb_build_object('accion', accion), timeout_milliseconds := 30000);
exception when others then raise warning 'mochuelin: %', sqlerrm; -- un aviso que falla nunca impide guardar el plato
end $$;
create function jornadas.al_pedir() returns trigger language plpgsql set search_path = '' as $$
declare j jornadas.jornada; autor jornadas.comensal; para uuid; t text;
begin
  if new.peticion_estado is null or (tg_op = 'UPDATE' and new.peticion is not distinct from old.peticion
     and new.peticion_estado is not distinct from old.peticion_estado and new.peticion_respuesta is not distinct from old.peticion_respuesta) then return null; end if;
  select * into j from jornadas.jornada x where x.id = new.jornada_id;
  select * into autor from jornadas.comensal x where x.id = new.comensal_id;
  if autor.anfitrion then return null; end if;
  if new.peticion_estado = 'pendiente' then
    select x.cuenta_id into para from jornadas.comensal x where x.jornada_id = j.id and x.anfitrion;
    -- si los platos son anónimos, el aviso tampoco dice de quién es
    t := case when j.autoria = 'nombre' then autor.nombre || ' te pide algo' else 'Te piden algo' end || ' para «' || new.titulo || '»: ' || new.peticion;
  else
    para := autor.cuenta_id;
    t := case new.peticion_estado when 'ok' then 'Concedido' else 'Hay un problema' end || ' para «' || new.titulo || '»: ' || coalesce(new.peticion_respuesta, new.peticion);
  end if;
  if para is null or not exists (select 1 from jornadas.suscripcion s where s.cuenta_id = para) then return null; end if;
  insert into jornadas.cola (cuenta_id, titulo, texto, ruta) values (para, j.nombre, left(t, 180), 'j/' || j.codigo);
  perform jornadas.llama('cola');
  return null;
end $$;
create trigger al_pedir after insert or update of peticion, peticion_estado, peticion_respuesta on jornadas.plato for each row execute function jornadas.al_pedir();

create function public.jg_srv_cola() returns jsonb language sql security definer set search_path = '' as $$
  with q as (delete from jornadas.cola x where x.id is not null returning *) -- la API exige siempre un WHERE
  select coalesce(jsonb_agg(jsonb_build_object('titulo', q.titulo, 'texto', q.texto, 'ruta', q.ruta, 'moviles', jornadas.moviles(q.cuenta_id)) order by q.id), '[]')
    from q where q.creado > now() - interval '1 day'
$$;

-- Mensaje de la administración: comprueba quién lo manda, lo apunta y devuelve los móviles.
create function public.jg_srv_mensaje(sesion text, titulo text, texto text, destino text, id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion); s jsonb; quien text;
begin
  if c.id is null or not c.admin then return '{"error":"permiso"}'; end if;
  if jornadas.limpio(titulo) is null or jornadas.limpio(texto) is null or char_length(titulo) > 60 or char_length(texto) > 180 then return '{"error":"texto"}'; end if;
  if destino not in ('todos', 'anfitriones', 'uno', 'yo') then return '{"error":"destino"}'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', x.endpoint, 'p256dh', x.p256dh, 'auth', x.auth)), '[]') into s
    from jornadas.suscripcion x join jornadas.cuenta y on y.id = x.cuenta_id
   where not y.bloqueada and case destino when 'todos' then true
     when 'anfitriones' then exists (select 1 from jornadas.comensal m where m.cuenta_id = y.id and m.anfitrion)
     when 'uno' then y.id = jg_srv_mensaje.id else y.id = c.id end;
  quien := case destino when 'uno' then (select y.nombre from jornadas.cuenta y where y.id = jg_srv_mensaje.id) else destino end;
  if destino <> 'yo' then
    insert into jornadas.mensaje (titulo, texto, destino, moviles) values (jornadas.limpio(jg_srv_mensaje.titulo), jornadas.limpio(jg_srv_mensaje.texto), coalesce(quien, '?'), jsonb_array_length(s));
  end if;
  return jsonb_build_object('moviles', s);
end $$;

create function public.jg_srv_mis_moviles(sesion text) returns jsonb language sql stable security definer set search_path = '' as
$$ select jornadas.moviles((jornadas.cuenta_de(sesion)).id) $$;

create function public.jg_srv_baja(endpoints text[]) returns void language sql security definer set search_path = '' as
$$ delete from jornadas.suscripcion s where s.endpoint = any(endpoints) $$;

-- Código para poner la contraseña de la administración sin pasar por el correo.
-- Solo se puede pedir desde el editor SQL: select jornadas.codigo_admin(); Vale 30 minutos y una sola vez.
create function jornadas.codigo_admin() returns text language plpgsql set search_path = '' as $$
declare correo text := (select a.valor from jornadas.ajuste a where a.clave = 'admin'); k text;
begin
  insert into jornadas.cuenta (email, nombre, admin) values (correo, 'Administración', true) on conflict (email) do update set admin = true;
  k := lpad((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 1000000)::text, 6, '0');
  update jornadas.codigo x set usado = true, clave = null where x.email = correo;
  insert into jornadas.codigo (email, hash, tipo) values (correo, jornadas.hash(correo || ':' || k), 'clave');
  return k;
end $$;

-- ───────────── permisos ─────────────
revoke all on all tables in schema jornadas from public, anon, authenticated;
revoke all on all functions in schema jornadas from public, anon, authenticated;
revoke all on function public.jg_crear(jsonb,text), public.jg_ver(text,text,bigint), public.jg_entrar(text,uuid,text,text),
  public.jg_foto(text,text,uuid), public.jg_accion(text,text,text,jsonb), public.jg_yo(text), public.jg_cuenta(text,text,jsonb),
  public.jg_admin(text,text,jsonb), public.jg_srv_codigo(text,text,text,text,text), public.jg_srv_confirmar(text,text,text), public.jg_srv_clave(text,text,text), public.jg_srv_google(text,text), public.jg_srv_ajuste(text,text),
  public.jg_srv_recordatorios(), public.jg_srv_cola(), public.jg_srv_mensaje(text,text,text,text,uuid), public.jg_srv_mis_moviles(text), public.jg_srv_baja(text[])
  from public, anon, authenticated;
grant execute on function public.jg_crear(jsonb,text), public.jg_ver(text,text,bigint), public.jg_entrar(text,uuid,text,text),
  public.jg_foto(text,text,uuid), public.jg_accion(text,text,text,jsonb), public.jg_yo(text), public.jg_cuenta(text,text,jsonb),
  public.jg_admin(text,text,jsonb) to anon;
grant execute on function public.jg_srv_codigo(text,text,text,text,text), public.jg_srv_confirmar(text,text,text), public.jg_srv_clave(text,text,text), public.jg_srv_google(text,text), public.jg_srv_ajuste(text,text),
  public.jg_srv_recordatorios(), public.jg_srv_cola(), public.jg_srv_mensaje(text,text,text,text,uuid), public.jg_srv_mis_moviles(text), public.jg_srv_baja(text[]) to service_role;

-- ───────────── puesta en marcha ─────────────
insert into jornadas.ajuste values ('admin', 'CORREO_ADMIN'), ('cron', jornadas.nuevo_token());
-- la cuenta de administración nace aquí, sin contraseña: nadie más puede registrarse con ese correo
insert into jornadas.cuenta (email, nombre, admin) select valor, 'Administración', true from jornadas.ajuste where clave = 'admin';
-- cada 15 minutos se miran los recordatorios (pg_cron y pg_net)
select cron.schedule('mochuelin-recordatorios', '*/15 * * * *', $cron$
  select jornadas.llama('recordatorios')
$cron$);
notify pgrst, 'reload schema';
commit;
