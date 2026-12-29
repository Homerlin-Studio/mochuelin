-- Mochuelín: los avisos son de cada persona. Los ve desde que se une, y puede leerlos, eliminarlos uno a uno o todos,
-- sin tocar los de los demás. Se puede ejecutar más de una vez. Necesita 008.
begin;
alter table jornadas.comensal add column if not exists aviso_desde bigint not null default 0;      -- hasta aquí no ve nada: es anterior a su llegada o lo eliminó todo
alter table jornadas.comensal add column if not exists avisos_leidos bigint[] not null default '{}'; -- leídos sueltos, por encima de aviso_visto
alter table jornadas.comensal add column if not exists avisos_fuera bigint[] not null default '{}';  -- eliminados sueltos, por encima de aviso_desde

create or replace function jornadas.avisos_de(j jornadas.jornada, yo jornadas.comensal) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('aviso_visto', yo.aviso_visto, 'avisos_mios', true, 'avisos', (
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'texto', a.texto, 'creado', a.creado,
        'leido', a.id <= yo.aviso_visto or a.id = any(yo.avisos_leidos)) order by a.id desc), '[]') from (
      select * from jornadas.aviso x where x.jornada_id = j.id and x.id > yo.aviso_desde and x.id <> all(yo.avisos_fuera)
         and x.de is distinct from yo.id and x.menos is distinct from yo.id
         and (x.para is null or x.para = yo.id) order by x.id desc limit 60) a))
$$;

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

-- «id» es el aviso o, en los «_todos», el último que la persona tenía a la vista: lo que llegue mientras tanto no se pierde
create or replace function public.jg_avisos(codigo text, token text, accion text, id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal; n bigint;
begin
  select * into j from jornadas.jornada x where x.codigo = lower(jg_avisos.codigo);
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  yo := jornadas.quien(j.id, token);
  if yo.id is null then perform jornadas.falla('Tu móvil ya no está vinculado a esta jornada.'); end if;
  select a.id into n from jornadas.aviso a where a.id = jg_avisos.id and a.jornada_id = j.id;
  if n is null then return jornadas.vista(j, yo); end if;
  update jornadas.comensal x set
    aviso_visto = case accion when 'leer_todos' then greatest(x.aviso_visto, n) else x.aviso_visto end,
    aviso_desde = case accion when 'quitar_todos' then greatest(x.aviso_desde, n) else x.aviso_desde end,
    avisos_leidos = case accion when 'leer' then array_append(array_remove(x.avisos_leidos, n), n)
      when 'leer_todos' then array(select y from unnest(x.avisos_leidos) y where y > n) else x.avisos_leidos end,
    avisos_fuera = case accion when 'quitar' then array_append(array_remove(x.avisos_fuera, n), n)
      when 'quitar_todos' then array(select y from unnest(x.avisos_fuera) y where y > n) else x.avisos_fuera end
   where x.id = yo.id returning * into yo;
  return jornadas.vista(j, yo);
end $$;
revoke all on function public.jg_avisos(text, text, text, bigint) from public, authenticated;
grant execute on function public.jg_avisos(text, text, text, bigint) to anon;
revoke all on function jornadas.avisos_de(jornadas.jornada, jornadas.comensal), jornadas.al_entrar() from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
