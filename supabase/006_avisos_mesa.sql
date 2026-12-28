-- Mochuelín: avisa a toda la mesa de cada plato nuevo y de cada cosa que se añade a la despensa.
-- Al tocar el aviso se abre su sección. Se puede ejecutar más de una vez. Necesita 002.
begin;
create or replace function jornadas.al_pedir() returns trigger language plpgsql set search_path = '' as $$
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
  insert into jornadas.cola (cuenta_id, titulo, texto, ruta) values (para, j.nombre, left(t, 180), 'j/' || j.codigo || '/menu');
  perform jornadas.llama('cola');
  return null;
end $$;

create or replace function jornadas.al_traer() returns trigger language plpgsql set search_path = '' as $$
declare j jornadas.jornada; quien jornadas.comensal; t text; pide boolean := false; seccion text := 'despensa';
begin
  select * into j from jornadas.jornada x where x.id = new.jornada_id;
  select * into quien from jornadas.comensal x where x.id = new.comensal_id;
  if tg_table_name = 'plato' then
    seccion := 'menu'; pide := new.peticion_estado is not null;
    -- con «Sorpresa al final» el aviso no dice de quién es
    t := case when j.autoria = 'nombre' then quien.nombre || ' trae ' else 'Hay un plato nuevo: ' end || new.titulo;
  else
    t := quien.nombre || ' añade a la despensa: ' || new.texto;
  end if;
  insert into jornadas.cola (cuenta_id, titulo, texto, ruta)
  select c.cuenta_id, j.nombre, left(t, 180), 'j/' || j.codigo || '/' || seccion from jornadas.comensal c
   where c.jornada_id = j.id and c.id <> quien.id
     and not (pide and c.anfitrion) -- al anfitrión ya le llega la petición de ese mismo plato
     and exists (select 1 from jornadas.suscripcion s where s.cuenta_id = c.cuenta_id);
  if found then perform jornadas.llama('cola'); end if;
  return null;
exception when others then raise warning 'mochuelin: %', sqlerrm; return null; -- un aviso que falla nunca impide guardar
end $$;
revoke all on function jornadas.al_traer(), jornadas.al_pedir() from public, anon, authenticated;
drop trigger if exists al_traer on jornadas.plato;
create trigger al_traer after insert on jornadas.plato for each row execute function jornadas.al_traer();
drop trigger if exists al_traer on jornadas.aporte;
create trigger al_traer after insert on jornadas.aporte for each row execute function jornadas.al_traer();
commit;
