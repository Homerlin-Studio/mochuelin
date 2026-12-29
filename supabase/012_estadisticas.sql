-- Mochuelín: estadísticas de uso para la administración. No toca los datos que ya hay. Se puede ejecutar más de una vez. Necesita 011.
-- Guarda hechos y recuentos, nunca alergias, direcciones, mensajes ni títulos. Al borrar una cuenta, lo suyo queda sin nombre o se borra.
begin;
-- Una fila por jornada, que sobrevive aunque la jornada se borre
create table if not exists jornadas.hecho (
  jornada uuid primary key, anfitrion uuid references jornadas.cuenta(id) on delete set null,
  creada timestamptz not null, fecha timestamptz, empezada timestamptz, terminada timestamptz, borrada timestamptz,
  invitados int not null default 0, platos int not null default 0, canciones int not null default 0, fotos int not null default 0, aportes int not null default 0, tipos jsonb not null default '{}'
);
create index if not exists hecho_anfitrion on jornadas.hecho (anfitrion, creada);
create table if not exists jornadas.asiste (
  jornada uuid not null, cuenta_id uuid not null references jornadas.cuenta(id) on delete cascade, desde timestamptz not null default now(), baja boolean not null default false,
  primary key (cuenta_id, jornada)
);
create index if not exists asiste_jornada on jornadas.asiste (jornada);
create table if not exists jornadas.visita (
  cuenta_id uuid not null references jornadas.cuenta(id) on delete cascade, dia date not null, aparato text check (aparato in ('iphone', 'android', 'ordenador')), instalada boolean,
  primary key (cuenta_id, dia)
);
create index if not exists visita_dia on jornadas.visita (dia);
create table if not exists jornadas.uso (
  id bigint generated always as identity primary key, cuando timestamptz not null default now(), cuenta_id uuid references jornadas.cuenta(id) on delete set null, jornada uuid not null,
  tipo text not null check (tipo in ('recuerdo', 'resumen', 'video', 'menu_pdf', 'menu_imagen', 'carta_pdf', 'carta_imagen', 'banda_sonora', 'invita', 'presume'))
);
create index if not exists uso_cuando on jornadas.uso (cuando);
create index if not exists uso_cuenta on jornadas.uso (cuenta_id, cuando);
create index if not exists uso_jornada on jornadas.uso (jornada, tipo);
alter table jornadas.hecho enable row level security; alter table jornadas.asiste enable row level security;
alter table jornadas.visita enable row level security; alter table jornadas.uso enable row level security;
revoke all on jornadas.hecho, jornadas.asiste, jornadas.visita, jornadas.uso from public, anon, authenticated;

create or replace function jornadas.hoy() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Europe/Madrid')::date $$;

-- Pone al día la fila de una jornada. Las de antes de las cuentas no cuentan
create or replace function jornadas.apunta(j jornadas.jornada, cambio text default null) returns void language plpgsql set search_path = '' as $$
declare casa uuid;
begin
  select c.cuenta_id into casa from jornadas.comensal c where c.jornada_id = j.id and c.anfitrion;
  if casa is null and not exists (select 1 from jornadas.hecho h where h.jornada = j.id) then return; end if;
  insert into jornadas.hecho as h (jornada, anfitrion, creada, fecha, empezada, terminada, borrada, invitados, platos, canciones, fotos, aportes, tipos)
  select j.id, casa, j.creada, j.fecha, case when cambio = 'directo' then now() end, case when cambio = 'terminada' then now() end, case when cambio = 'borrada' then now() end,
    (select count(*) from jornadas.comensal c where c.jornada_id = j.id and not c.anfitrion and c.cuenta_id is not null),
    count(p.id), count(p.cancion), count(p.foto_id), (select count(*) from jornadas.aporte a where a.jornada_id = j.id),
    coalesce((select jsonb_object_agg(t.k, t.n) from (select x.tipo || ':' || split_part(x.categoria, ':', 1) k, count(*) n from jornadas.plato x where x.jornada_id = j.id group by 1) t), '{}')
  from jornadas.plato p where p.jornada_id = j.id
  on conflict (jornada) do update set anfitrion = coalesce(excluded.anfitrion, h.anfitrion), fecha = excluded.fecha, empezada = coalesce(h.empezada, excluded.empezada), terminada = coalesce(h.terminada, excluded.terminada),
    borrada = excluded.borrada, invitados = excluded.invitados, platos = excluded.platos, canciones = excluded.canciones, fotos = excluded.fotos, aportes = excluded.aportes, tipos = excluded.tipos;
end $$;

create or replace function jornadas.mide_mesa() returns trigger language plpgsql set search_path = '' as $$
declare j jornadas.jornada; c jornadas.comensal;
begin
  if tg_op = 'DELETE' then c := old; else c := new; end if;
  select * into j from jornadas.jornada x where x.id = c.jornada_id;
  if not found then return null; end if; -- se está borrando la jornada entera: ya quedó apuntada
  if tg_op = 'DELETE' then
    if j.estado in ('abierta', 'cerrada') and c.cuenta_id is not null then update jornadas.asiste a set baja = true where a.cuenta_id = c.cuenta_id and a.jornada = j.id; end if;
  elsif c.cuenta_id is not null and not c.anfitrion then
    insert into jornadas.asiste (jornada, cuenta_id) values (j.id, c.cuenta_id) on conflict (cuenta_id, jornada) do update set baja = false;
  end if;
  perform jornadas.apunta(j);
  return null;
exception when others then raise warning 'mochuelin: %', sqlerrm; return null; -- medir nunca impide usar la app
end $$;
drop trigger if exists mide_mesa on jornadas.comensal;
create trigger mide_mesa after insert or delete or update of cuenta_id on jornadas.comensal for each row execute function jornadas.mide_mesa();

create or replace function jornadas.mide_jornada() returns trigger language plpgsql set search_path = '' as $$
begin
  begin
    if tg_op = 'DELETE' then perform jornadas.apunta(old, 'borrada'); else perform jornadas.apunta(new, case when new.estado <> old.estado then new.estado end); end if;
  exception when others then raise warning 'mochuelin: %', sqlerrm;
  end;
  if tg_op = 'DELETE' then return old; end if;
  return null;
end $$;
drop trigger if exists mide_jornada on jornadas.jornada;
create trigger mide_jornada after update of estado, fecha on jornadas.jornada for each row execute function jornadas.mide_jornada();
drop trigger if exists mide_borrado on jornadas.jornada;
create trigger mide_borrado before delete on jornadas.jornada for each row execute function jornadas.mide_jornada();

create or replace function jornadas.mide_visita() returns trigger language plpgsql set search_path = '' as $$
begin
  insert into jornadas.visita (cuenta_id, dia) values (new.id, jornadas.hoy()) on conflict do nothing; return null;
exception when others then raise warning 'mochuelin: %', sqlerrm; return null;
end $$;
drop trigger if exists mide_visita on jornadas.cuenta;
create trigger mide_visita after insert or update of vista on jornadas.cuenta for each row execute function jornadas.mide_visita();

-- Lo que ya hay: solo la primera vez
do $$ declare j jornadas.jornada; begin
  if exists (select 1 from jornadas.hecho) then return; end if;
  for j in select * from jornadas.jornada loop perform jornadas.apunta(j); end loop;
  update jornadas.hecho h set empezada = coalesce((select min(p.servido) from jornadas.plato p where p.jornada_id = h.jornada), x.creada), terminada = case when x.estado = 'terminada' then coalesce((select max(p.servido) from jornadas.plato p where p.jornada_id = h.jornada), x.creada) end
    from jornadas.jornada x where x.id = h.jornada and x.estado in ('directo', 'terminada');
  insert into jornadas.asiste (jornada, cuenta_id, desde) select c.jornada_id, c.cuenta_id, greatest(c.creado, y.creada) from jornadas.comensal c join jornadas.cuenta y on y.id = c.cuenta_id where not c.anfitrion on conflict do nothing;
  insert into jornadas.visita (cuenta_id, dia) select y.id, (t.v at time zone 'Europe/Madrid')::date from jornadas.cuenta y, lateral (values (y.creada), (y.vista)) t(v) where t.v is not null on conflict do nothing;
end $$;

-- Lo que solo sabe el móvil: si se abre o se descarga el recuerdo, y desde qué aparato se entra
create or replace function public.jg_uso(sesion text, tipo text, codigo text default null, instalada boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion); q uuid;
begin
  if c.id is null then return; end if;
  if tipo in ('iphone', 'android', 'ordenador') then
    insert into jornadas.visita as v (cuenta_id, dia, aparato, instalada) values (c.id, jornadas.hoy(), jg_uso.tipo, coalesce(jg_uso.instalada, false))
    on conflict (cuenta_id, dia) do update set aparato = excluded.aparato, instalada = excluded.instalada or coalesce(v.instalada, false); return;
  end if;
  if tipo not in ('recuerdo', 'resumen', 'video', 'menu_pdf', 'menu_imagen', 'carta_pdf', 'carta_imagen', 'banda_sonora', 'invita', 'presume') then return; end if;
  select j.id into q from jornadas.jornada j join jornadas.comensal m on m.jornada_id = j.id where j.codigo = lower(jg_uso.codigo) and m.cuenta_id = c.id;
  if q is null or (select count(*) from jornadas.uso u where u.cuenta_id = c.id and u.cuando > now() - interval '1 day') >= 300 then return; end if;
  if exists (select 1 from jornadas.uso u where u.cuenta_id = c.id and u.jornada = q and u.tipo = jg_uso.tipo and u.cuando > now() - interval '10 minutes') then return; end if;
  insert into jornadas.uso (cuenta_id, jornada, tipo) values (c.id, q, jg_uso.tipo);
end $$;

create or replace function public.jg_estadisticas(sesion text, dias int default 90) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion); d0 timestamptz; dp timestamptz; paso text; hoy date := jornadas.hoy(); r jsonb;
begin
  if c.id is null or not c.admin then perform jornadas.falla('Solo para la administración.'); end if;
  d0 := case when dias > 0 then now() - make_interval(days => dias) else '-infinity' end;
  dp := case when dias > 0 then now() - make_interval(days => dias * 2) end; -- el mismo tiempo justo antes, para comparar
  paso := case when dias between 1 and 100 then 'week' else 'month' end;

  with anf as ( -- cada anfitrión, desde el principio
      select h.anfitrion id, min(h.creada) primera, max(h.creada) ultima, count(*) montadas, count(h.empezada) celebradas, coalesce(sum(h.invitados) filter (where h.empezada is not null), 0) sentados from jornadas.hecho h where h.anfitrion is not null group by 1),
    entre as (select extract(epoch from h.creada - lag(h.creada) over w) / 86400 d, row_number() over w n from jornadas.hecho h where h.anfitrion is not null and h.empezada is not null window w as (partition by h.anfitrion order by h.creada)),
    inv as ( -- quien llegó como invitado antes de montar nada
      select a.cuenta_id id, min(a.desde) entro, min(an.primera) monto from jornadas.asiste a left join anf an on an.id = a.cuenta_id group by 1 having min(an.primera) is null or min(an.primera) > min(a.desde)),
    traida as ( -- cuenta nueva que nació de una invitación, y quién la trajo
      select y.id, y.creada, (select h.anfitrion from jornadas.asiste a join jornadas.hecho h on h.jornada = a.jornada where a.cuenta_id = y.id order by a.desde limit 1) por
        from jornadas.cuenta y join inv i on i.id = y.id where i.entro <= y.creada + interval '1 day'),
    mon as (select * from jornadas.hecho h where h.creada >= d0),
    cel as (select * from jornadas.hecho h where h.empezada >= d0),
    fin as (select * from jornadas.hecho h where h.terminada >= d0),
    us as (select * from jornadas.uso u where u.cuando >= d0),
    baja as (select array['video', 'menu_pdf', 'menu_imagen'] t),
    tramos as (select g::date ini, (g + ('1 ' || paso)::interval)::date fin from generate_series(
        date_trunc(paso, greatest(d0 at time zone 'Europe/Madrid', (select min(y.creada) from jornadas.cuenta y) at time zone 'Europe/Madrid', now() at time zone 'Europe/Madrid' - interval '24 months')), date_trunc(paso, now() at time zone 'Europe/Madrid'), ('1 ' || paso)::interval) g)
  select jsonb_build_object(
    'dias', dias, 'paso', paso, 'desde', (select min(h.creada) from jornadas.hecho h),
    'crece', jsonb_build_object('usuarios', (select count(*) from jornadas.cuenta), 'altas', (select count(*) from jornadas.cuenta y where y.creada >= d0),
      'altas_antes', case when dp is not null then (select count(*) from jornadas.cuenta y where y.creada >= dp and y.creada < d0) end,
      'por_invitacion', (select count(*) from traida t where t.creada >= d0), 'hoy', (select count(*) from jornadas.visita v where v.dia = hoy),
      'semana', (select count(distinct v.cuenta_id) from jornadas.visita v where v.dia > hoy - 7), 'mes', (select count(distinct v.cuenta_id) from jornadas.visita v where v.dia > hoy - 30),
      'sin_estrenar', (select count(*) from jornadas.cuenta y where not exists (select 1 from anf where anf.id = y.id) and not exists (select 1 from jornadas.asiste a where a.cuenta_id = y.id)),
      'con_avisos', (select count(distinct s.cuenta_id) from jornadas.suscripcion s)),
    'serie', (select jsonb_agg(jsonb_build_object('ini', t.ini,
        'altas', (select count(*) from jornadas.cuenta y where (y.creada at time zone 'Europe/Madrid')::date >= t.ini and (y.creada at time zone 'Europe/Madrid')::date < t.fin),
        'activos', (select count(distinct v.cuenta_id) from jornadas.visita v where v.dia >= t.ini and v.dia < t.fin),
        'celebradas', (select count(*) from jornadas.hecho h where (h.empezada at time zone 'Europe/Madrid')::date >= t.ini and (h.empezada at time zone 'Europe/Madrid')::date < t.fin),
        'recuerdos', (select count(*) from jornadas.uso u where u.tipo = 'recuerdo' and (u.cuando at time zone 'Europe/Madrid')::date >= t.ini and (u.cuando at time zone 'Europe/Madrid')::date < t.fin)) order by t.ini) from tramos t),
    'anfitriones', (select jsonb_build_object('total', count(*), 'celebran', count(*) filter (where celebradas >= 1), 'repiten', count(*) filter (where celebradas >= 2),
        'reparto', jsonb_build_array(count(*) filter (where celebradas = 1), count(*) filter (where celebradas = 2), count(*) filter (where celebradas = 3), count(*) filter (where celebradas >= 4)),
        'dormidos', count(*) filter (where celebradas >= 1 and ultima < now() - interval '90 days'),
        'dias_entre', (select percentile_cont(0.5) within group (order by e.d) from entre e where e.n = 2)) from anf),
    'invitados', (select jsonb_build_object('total', count(*), 'organizan', count(*) filter (where monto is not null), 'dias', percentile_cont(0.5) within group (order by extract(epoch from monto - entro) / 86400) filter (where monto is not null),
        'repiten', (select count(*) from (select 1 from jornadas.asiste a where not a.baja group by a.cuenta_id having count(*) >= 2) z),
        'traidos', (select count(*) from traida), 'bajas', (select count(*) from jornadas.asiste a where a.baja and a.desde >= d0), 'entradas', (select count(*) from jornadas.asiste a where a.desde >= d0)) from inv),
    'embudo', (select jsonb_build_object('montadas', count(*), 'con_invitados', count(*) filter (where m.invitados > 0), 'empezadas', count(m.empezada), 'terminadas', count(m.terminada),
        'recuerdo', count(*) filter (where m.terminada is not null and exists (select 1 from jornadas.uso u where u.jornada = m.jornada and u.tipo = 'recuerdo')),
        'descarga', count(*) filter (where m.terminada is not null and exists (select 1 from jornadas.uso u, baja where u.jornada = m.jornada and u.tipo = any(baja.t))),
        'borradas', count(*) filter (where m.borrada is not null and m.empezada is null)) from mon m),
    'recuerdos', jsonb_build_object('asistentes', (select coalesce(sum(f.invitados + 1), 0) from fin f), 'jornadas', (select count(*) from fin),
      'abren', (select count(distinct (u.cuenta_id, u.jornada)) from jornadas.uso u join fin f on f.jornada = u.jornada where u.tipo = 'recuerdo'),
      'bajan', (select count(distinct (u.cuenta_id, u.jornada)) from jornadas.uso u join fin f on f.jornada = u.jornada, baja where u.tipo = any(baja.t)),
      'vuelven', (select count(distinct (u.cuenta_id, u.jornada)) from us u join jornadas.hecho h on h.jornada = u.jornada where u.tipo = 'recuerdo' and u.cuando > h.terminada + interval '7 days'),
      'usos', (select coalesce(jsonb_object_agg(z.tipo, jsonb_build_object('veces', z.n, 'personas', z.p)), '{}') from (select u.tipo, count(*) n, count(distinct u.cuenta_id) p from us u group by 1) z)),
    'mesa', (select jsonb_build_object('celebradas', count(*), 'personas', avg(x.invitados + 1), 'platos', avg(x.platos), 'canciones', sum(x.canciones)::numeric / nullif(sum(x.platos), 0), 'fotos', sum(x.fotos)::numeric / nullif(sum(x.platos), 0), 'aportes', avg(x.aportes),
        'antelacion', percentile_cont(0.5) within group (order by extract(epoch from x.fecha - x.creada) / 86400) filter (where x.fecha > x.creada),
        'tamano', jsonb_build_array(count(*) filter (where x.invitados <= 1), count(*) filter (where x.invitados between 2 and 3), count(*) filter (where x.invitados between 4 and 5), count(*) filter (where x.invitados between 6 and 7), count(*) filter (where x.invitados >= 8))) from cel x),
    'tipos', (select coalesce(jsonb_agg(jsonb_build_object('k', z.k, 'n', z.n) order by z.n desc, z.k), '[]') from (select e.key k, sum(e.value::int) n from cel x, jsonb_each_text(x.tipos) e group by 1 order by 2 desc, 1 limit 8) z),
    'semana', (select jsonb_agg((select count(*) from mon m where m.fecha is not null and not (m.borrada is not null and m.empezada is null) and extract(isodow from m.fecha at time zone 'Europe/Madrid') = g) order by g) from generate_series(1, 7) g),
    'meses', (select jsonb_agg((select count(*) from mon m where m.fecha is not null and not (m.borrada is not null and m.empezada is null) and extract(month from m.fecha at time zone 'Europe/Madrid') = g) order by g) from generate_series(1, 12) g),
    'aparatos', (select jsonb_build_object('iphone', count(*) filter (where z.aparato = 'iphone'), 'android', count(*) filter (where z.aparato = 'android'), 'ordenador', count(*) filter (where z.aparato = 'ordenador'), 'instalada', count(*) filter (where z.instalada))
      from (select distinct on (v.cuenta_id) v.aparato, v.instalada from jornadas.visita v where v.aparato is not null and v.dia > hoy - 90 order by v.cuenta_id, v.dia desc) z),
    'vuelta', (select coalesce(jsonb_agg(jsonb_build_object('mes', z.mes, 'altas', z.n, 'vuelven', z.v) order by z.mes desc), '[]') from (
      select m.mes, count(y.id) n, (select jsonb_agg(case when (m.mes + make_interval(months => k))::date <= hoy then (select count(*) from jornadas.cuenta w where date_trunc('month', w.creada at time zone 'Europe/Madrid')::date = m.mes
            and exists (select 1 from jornadas.visita v where v.cuenta_id = w.id and date_trunc('month', v.dia)::date = (m.mes + make_interval(months => k))::date)) end order by k) from generate_series(1, 3) k) v
        from (select (date_trunc('month', hoy) - make_interval(months => g))::date mes from generate_series(0, 5) g) m join jornadas.cuenta y on date_trunc('month', y.creada at time zone 'Europe/Madrid')::date = m.mes group by m.mes) z),
    'mejores', (select coalesce(jsonb_agg(to_jsonb(z)), '[]') from (select y.nombre, an.montadas, an.celebradas, an.sentados, (select count(*) from traida t where t.por = an.id) traidos
        from anf an join jornadas.cuenta y on y.id = an.id order by an.celebradas desc, traidos desc, an.montadas desc, y.creada limit 10) z)
  ) into r;
  return r;
end $$;
revoke all on function public.jg_uso(text, text, text, boolean), public.jg_estadisticas(text, int) from public, authenticated;
grant execute on function public.jg_uso(text, text, text, boolean), public.jg_estadisticas(text, int) to anon;
revoke all on function jornadas.hoy(), jornadas.apunta(jornadas.jornada, text), jornadas.mide_mesa(), jornadas.mide_jornada(), jornadas.mide_visita() from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
