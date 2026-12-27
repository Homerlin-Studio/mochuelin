-- Borra Mochuelín por completo sin tocar nada más de la base de datos.
select cron.unschedule(jobid) from cron.job where jobname = 'mochuelin-recordatorios';
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'jg\_%' loop execute 'drop function ' || f; end loop;
end $$;
drop schema if exists jornadas cascade;
