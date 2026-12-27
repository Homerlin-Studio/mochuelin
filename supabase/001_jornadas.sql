-- MOCHUELÍN · Jornadas gastronómicas y musicales
-- Vive en su propio esquema («jornadas»), aparte de cualquier otra aplicación
-- de la misma base de datos. No usa auth, storage ni tablas de «public».
-- El navegador solo puede llamar a las cinco funciones públicas jg_*.
-- Para desinstalar: 999_desinstalar.sql

create schema if not exists jornadas;
revoke all on schema jornadas from public;

create table jornadas.jornada (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null check (char_length(nombre) between 1 and 60),
  fecha timestamptz,
  lugar text check (char_length(lugar) <= 120),
  mapa text check (char_length(mapa) <= 400), -- dirección, coordenadas o enlace de Google Maps
  autoria text not null default 'nombre' check (autoria in ('nombre','final','secreto')),
  votaciones boolean not null default true,
  votos_anonimos boolean not null default true,
  un_plato boolean not null default false,
  orden_modo text not null default 'sistema' check (orden_modo in ('sistema','anfitrion')),
  estado text not null default 'abierta' check (estado in ('abierta','cerrada','directo','terminada')),
  plantilla text not null default 'mantel' check (char_length(plantilla) <= 30),
  formato text not null default 'a4' check (formato in ('a4','a5','movil')),
  playlist text check (char_length(playlist) <= 200),
  plato_actual uuid,
  votando boolean not null default false,
  rev bigint not null default 1,
  creada timestamptz not null default now()
);

create table jornadas.comensal (
  id uuid primary key default gen_random_uuid(),
  jornada_id uuid not null references jornadas.jornada(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 30),
  anfitrion boolean not null default false,
  color smallint not null default 0,
  token_hash bytea,
  creado timestamptz not null default now()
);
create unique index comensal_nombre on jornadas.comensal (jornada_id, lower(nombre));

create table jornadas.plato (
  id uuid primary key default gen_random_uuid(),
  jornada_id uuid not null references jornadas.jornada(id) on delete cascade,
  comensal_id uuid not null references jornadas.comensal(id) on delete cascade,
  tipo text not null check (tipo in ('principal','postre')),
  titulo text not null check (char_length(titulo) between 1 and 80),
  como_comer text check (char_length(como_comer) <= 280),
  categoria text not null default 'otro' check (char_length(categoria) <= 20),
  cancion jsonb check (pg_column_size(cancion) < 2000),
  foto_id uuid,
  peticion text check (char_length(peticion) <= 200),
  peticion_estado text check (peticion_estado in ('pendiente','ok','problema')),
  peticion_respuesta text check (char_length(peticion_respuesta) <= 200),
  orden int,
  servido timestamptz,
  creado timestamptz not null default now()
);
create index plato_jornada on jornadas.plato (jornada_id);
create index plato_comensal on jornadas.plato (comensal_id);

create table jornadas.foto (
  id uuid primary key default gen_random_uuid(),
  plato_id uuid not null unique references jornadas.plato(id) on delete cascade,
  datos text not null check (char_length(datos) <= 420000 and datos ~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$')
);

create table jornadas.aporte (
  id uuid primary key default gen_random_uuid(),
  jornada_id uuid not null references jornadas.jornada(id) on delete cascade,
  comensal_id uuid not null references jornadas.comensal(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 80),
  creado timestamptz not null default now()
);
create index aporte_jornada on jornadas.aporte (jornada_id);
create index aporte_comensal on jornadas.aporte (comensal_id);

create table jornadas.voto (
  plato_id uuid not null references jornadas.plato(id) on delete cascade,
  comensal_id uuid not null references jornadas.comensal(id) on delete cascade,
  estrellas smallint not null check (estrellas between 1 and 5),
  primary key (plato_id, comensal_id)
);
create index voto_comensal on jornadas.voto (comensal_id);

alter table jornadas.jornada  enable row level security;
alter table jornadas.comensal enable row level security;
alter table jornadas.plato    enable row level security;
alter table jornadas.foto     enable row level security;
alter table jornadas.aporte   enable row level security;
alter table jornadas.voto     enable row level security;

-- ───────────── ayudas internas ─────────────
create function jornadas.hash(t text) returns bytea language sql immutable set search_path = '' as
$$ select pg_catalog.sha256(pg_catalog.convert_to(t, 'UTF8')) $$;

create function jornadas.nuevo_token() returns text language sql volatile set search_path = '' as
$$ select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') $$;

create function jornadas.nuevo_codigo() returns text language plpgsql volatile set search_path = '' as $$
declare abc text := 'abcdefghjkmnpqrstuvwxyz23456789'; c text; b bytea;
begin
  loop
    b := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
    -- los bytes 6 y 8 de un uuid v4 no son del todo aleatorios: se saltan
    select string_agg(substr(abc, 1 + get_byte(b, i) % 31, 1), '') into c
      from unnest(array[0,1,2,3,4,5,10,11,12,13]) i;
    exit when not exists (select 1 from jornadas.jornada where codigo = c);
  end loop;
  return c;
end $$;

create function jornadas.limpio(t text) returns text language sql immutable set search_path = '' as
$$ select nullif(btrim(regexp_replace(t, '[[:cntrl:]]+', ' ', 'g')), '') $$;

create function jornadas.falla(m text) returns void language plpgsql set search_path = '' as
$$ begin raise exception using errcode = 'P0001', message = m; end $$;

-- Lo que ve cada comensal. Los secretos (autoría, votos) se filtran AQUÍ,
-- nunca en el navegador.
create function jornadas.vista(j jornadas.jornada, yo jornadas.comensal) returns jsonb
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
        'vinculado', c.token_hash is not null,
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

-- ───────────── funciones públicas ─────────────

-- Crea una jornada. Quien la crea es el anfitrión.
create function public.jg_crear(datos jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal; tok text := jornadas.nuevo_token(); n text; i int := 1;
begin
  -- freno para proteger la base de datos compartida
  if (select count(*) from jornadas.jornada where creada > now() - interval '1 day') >= 150 then
    perform jornadas.falla('Hoy se han creado demasiadas jornadas. Prueba mañana.');
  end if;
  if jornadas.limpio(datos->>'nombre') is null then perform jornadas.falla('Ponle nombre a la jornada.'); end if;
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
  insert into jornadas.comensal (jornada_id, nombre, anfitrion, color, token_hash)
  values (j.id, jornadas.limpio(datos->>'anfitrion'), true, 0, jornadas.hash(tok)) returning * into yo;
  for n in select jornadas.limpio(x) from jsonb_array_elements_text(coalesce(datos->'comensales', '[]')) x loop
    if n is not null then
      insert into jornadas.comensal (jornada_id, nombre, color, creado)
      values (j.id, n, i % 8, now() + i * interval '1 millisecond')
      on conflict (jornada_id, lower(nombre)) do nothing;
      i := i + 1;
    end if;
  end loop;
  return jsonb_build_object('codigo', j.codigo, 'token', tok, 'jornada', jornadas.vista(j, yo));
end $$;

-- Estado de la jornada. Sin llave solo se ve la lista de nombres para elegir quién eres.
-- Con «rev» igual a la actual devuelve null (nada nuevo).
create function public.jg_ver(codigo text, token text default null, rev bigint default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal;
begin
  select * into j from jornadas.jornada x where x.codigo = lower(jg_ver.codigo);
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  if token is not null then
    select * into yo from jornadas.comensal c where c.jornada_id = j.id and c.token_hash = jornadas.hash(token);
  end if;
  if yo.id is null then
    return jsonb_build_object('invitacion', true, 'codigo', j.codigo, 'nombre', j.nombre, 'fecha', j.fecha,
      'lugar', j.lugar, 'estado', j.estado, 'comensales', (select jsonb_agg(jsonb_build_object(
        'id', c.id, 'nombre', c.nombre, 'anfitrion', c.anfitrion, 'color', c.color, 'vinculado', c.token_hash is not null)
        order by c.anfitrion desc, c.creado, c.nombre) from jornadas.comensal c where c.jornada_id = j.id));
  end if;
  if rev = j.rev then return null; end if;
  return jornadas.vista(j, yo);
end $$;

-- «Soy yo»: se vincula a un nombre libre o crea uno nuevo.
create function public.jg_entrar(codigo text, comensal uuid default null, nombre text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal; tok text := jornadas.nuevo_token(); n int;
begin
  select * into j from jornadas.jornada x where x.codigo = lower(jg_entrar.codigo) for update;
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  if comensal is not null then
    update jornadas.comensal c set token_hash = jornadas.hash(tok)
     where c.id = jg_entrar.comensal and c.jornada_id = j.id and c.token_hash is null returning * into yo;
    if yo.id is null then
      perform jornadas.falla('Ese nombre ya lo ha cogido alguien. Si eres tú en otro móvil, pide al anfitrión que lo libere.');
    end if;
  else
    if jornadas.limpio(nombre) is null then perform jornadas.falla('Escribe tu nombre.'); end if;
    select count(*) into n from jornadas.comensal c where c.jornada_id = j.id;
    if n >= 41 then perform jornadas.falla('La mesa está llena.'); end if;
    if exists (select 1 from jornadas.comensal c where c.jornada_id = j.id and lower(c.nombre) = lower(jornadas.limpio(jg_entrar.nombre))) then
      perform jornadas.falla('Ya hay alguien con ese nombre. Elígelo en la lista o añade tu apellido.');
    end if;
    insert into jornadas.comensal (jornada_id, nombre, color, token_hash)
    values (j.id, jornadas.limpio(nombre), n % 8, jornadas.hash(tok)) returning * into yo;
  end if;
  update jornadas.jornada x set rev = x.rev + 1 where x.id = j.id returning * into j;
  return jsonb_build_object('codigo', j.codigo, 'token', tok, 'jornada', jornadas.vista(j, yo));
end $$;

-- Foto de un plato (solo con llave de esa jornada).
create function public.jg_foto(codigo text, token text, foto uuid) returns text
language sql stable security definer set search_path = '' as $$
  select f.datos from jornadas.foto f
    join jornadas.plato p on p.id = f.plato_id
    join jornadas.jornada j on j.id = p.jornada_id
    join jornadas.comensal c on c.jornada_id = j.id and c.token_hash = jornadas.hash(jg_foto.token)
   where f.id = jg_foto.foto and j.codigo = lower(jg_foto.codigo)
$$;

-- Todas las acciones con la jornada ya empezada.
create function public.jg_accion(codigo text, token text, accion text, datos jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  j jornadas.jornada; yo jornadas.comensal; p jornadas.plato; c jornadas.comensal;
  s text; f uuid; k int; ids uuid[]; pet text;
begin
  -- el bloqueo de fila pone en fila las acciones de una misma jornada
  select * into j from jornadas.jornada x where x.codigo = lower(jg_accion.codigo) for update;
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  select * into yo from jornadas.comensal x where x.jornada_id = j.id and x.token_hash = jornadas.hash(token);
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
      fecha = case when datos ? 'fecha' then nullif(datos->>'fecha','')::timestamptz else x.fecha end,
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
    update jornadas.comensal x set token_hash = null where x.id = (datos->>'id')::uuid and x.jornada_id = j.id and not x.anfitrion;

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

-- ───────────── permisos ─────────────
revoke all on all tables in schema jornadas from public;
revoke all on all functions in schema jornadas from public;
revoke all on function public.jg_crear(jsonb), public.jg_ver(text,text,bigint), public.jg_entrar(text,uuid,text),
  public.jg_foto(text,text,uuid), public.jg_accion(text,text,text,jsonb) from public, authenticated;
grant execute on function public.jg_crear(jsonb), public.jg_ver(text,text,bigint), public.jg_entrar(text,uuid,text),
  public.jg_foto(text,text,uuid), public.jg_accion(text,text,text,jsonb) to anon;
