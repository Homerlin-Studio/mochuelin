-- Borra Mochuelín por completo sin tocar nada más de la base de datos.
drop function if exists public.jg_crear(jsonb), public.jg_ver(text,text,bigint), public.jg_entrar(text,uuid,text),
  public.jg_foto(text,text,uuid), public.jg_accion(text,text,text,jsonb);
drop schema if exists jornadas cascade;
