-- Mochuelín: si el anfitrión cambia el día o la hora, se avisa a quien ya está en la mesa. Se puede ejecutar más de una vez. Necesita 010.
begin;
alter table jornadas.aviso drop constraint if exists aviso_tipo_check;
alter table jornadas.aviso add constraint aviso_tipo_check check (tipo in ('entra', 'baja', 'plato', 'despensa', 'peticion', 'respuesta', 'recordatorio', 'recuerdo', 'alergia', 'fecha'));

create or replace function jornadas.al_mover() returns trigger language plpgsql set search_path = '' as $$
declare f timestamp := new.fecha at time zone 'Europe/Madrid'; dia text; h text;
begin
  dia := (array['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'])[extract(isodow from f)::int] || ' ' || extract(day from f)::int || ' de '
    || (array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'])[extract(month from f)::int];
  h := to_char(f, 'HH24:MI');
  delete from jornadas.aviso x where x.jornada_id = new.id and x.tipo = 'fecha'; -- una fecha que ya no vale solo confunde
  perform jornadas.avisa(new, 'fecha', case when f::date = (old.fecha at time zone 'Europe/Madrid')::date then 'Cambia la hora: ahora es a las ' || h || ', el ' || dia
    else 'Cambia la fecha: ahora es el ' || dia || ' a las ' || h end, (select c.id from jornadas.comensal c where c.jornada_id = new.id and c.anfitrion limit 1));
  return null;
end $$;
revoke all on function jornadas.al_mover() from public, anon, authenticated;
drop trigger if exists al_mover on jornadas.jornada;
create trigger al_mover after update of fecha on jornadas.jornada for each row
  when (new.fecha is not null and new.estado in ('abierta', 'cerrada') and date_trunc('minute', new.fecha) is distinct from date_trunc('minute', old.fecha)) execute function jornadas.al_mover();
commit;
