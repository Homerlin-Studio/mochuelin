-- Mochuelín: una jornada empezada ya no la borra el anfitrión para todos. Cada uno la quita de su lista si quiere,
-- las estadísticas no bajan y «por celebrar» solo cuenta las que no han empezado. No cambia los datos que ya hay.
-- Se puede ejecutar más de una vez. Necesita 002, 003 y 005.
begin;
alter table jornadas.comensal add column if not exists quitada boolean not null default false;
-- Jornadas celebradas que ya no existen, para que sigan contando
alter table jornadas.cuenta add column if not exists pasadas_anfitrion int not null default 0;
alter table jornadas.cuenta add column if not exists pasadas_invitado int not null default 0;

create or replace function jornadas.al_borrar() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.estado in ('directo', 'terminada') then
    update jornadas.cuenta c set pasadas_anfitrion = c.pasadas_anfitrion + m.anfitrion::int, pasadas_invitado = c.pasadas_invitado + (not m.anfitrion)::int
      from jornadas.comensal m where m.jornada_id = old.id and m.cuenta_id = c.id;
    insert into jornadas.ajuste as a (clave, valor) values ('jornadas_pasadas', '1') on conflict (clave) do update set valor = (a.valor::int + 1)::text;
  end if;
  return old;
end $$;
revoke all on function jornadas.al_borrar() from public, anon, authenticated;
drop trigger if exists al_borrar on jornadas.jornada;
create trigger al_borrar before delete on jornadas.jornada for each row execute function jornadas.al_borrar();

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

create or replace function public.jg_yo(sesion text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion);
begin
  if c.id is null then return null; end if;
  if c.vista < now() - interval '10 minutes' then update jornadas.cuenta x set vista = now() where x.id = c.id; end if;
  return jsonb_build_object('email', c.email, 'nombre', c.nombre, 'admin', c.admin, 'avatar', jornadas.avatar_de(c.id, c.id),
    'jornadas', (select coalesce(jsonb_agg(jsonb_build_object('codigo', j.codigo, 'nombre', j.nombre, 'fecha', j.fecha,
        'estado', j.estado, 'anfitrion', m.anfitrion) order by j.fecha desc nulls last), '[]')
      from jornadas.comensal m join jornadas.jornada j on j.id = m.jornada_id where m.cuenta_id = c.id and not m.quitada), 'conserva', true);
end $$;

create or replace function public.jg_admin(sesion text, accion text, datos jsonb default '{}') returns jsonb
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
      'jornadas', (select count(*) from jornadas.jornada) + coalesce((select a.valor::int from jornadas.ajuste a where a.clave = 'jornadas_pasadas'), 0), 'proximas', (select count(*) from jornadas.jornada j where j.fecha > now() and j.estado in ('abierta', 'cerrada')),
      'correos_hoy', (select count(*) from jornadas.codigo k where k.creado > now() - interval '1 day'),
      'mensajes', (select coalesce(jsonb_agg(to_jsonb(m) order by m.id desc), '[]') from (select * from jornadas.mensaje order by id desc limit 15) m));
  when 'usuarios' then
    q := '%' || replace(replace(lower(coalesce(jornadas.limpio(datos->>'q'), '')), '%', ''), '_', '\_') || '%';
    return jsonb_build_object('total', (select count(*) from jornadas.cuenta x where x.email like q or lower(x.nombre) like q),
      'lista', (select coalesce(jsonb_agg(to_jsonb(u) order by u.creada desc, u.id), '[]') from (
        select x.id, x.email, x.nombre, x.admin, x.bloqueada, x.creada, x.vista,
          (select count(*) from jornadas.comensal m where m.cuenta_id = x.id and m.anfitrion) + x.pasadas_anfitrion anfitrion,
          (select count(*) from jornadas.comensal m where m.cuenta_id = x.id and not m.anfitrion) + x.pasadas_invitado invitado,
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

create or replace function public.jg_srv_mensaje(sesion text, titulo text, texto text, destino text, id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c jornadas.cuenta := jornadas.cuenta_de(sesion); s jsonb; quien text;
begin
  if c.id is null or not c.admin then return '{"error":"permiso"}'; end if;
  if jornadas.limpio(titulo) is null or jornadas.limpio(texto) is null or char_length(titulo) > 60 or char_length(texto) > 180 then return '{"error":"texto"}'; end if;
  if destino not in ('todos', 'anfitriones', 'uno', 'yo') then return '{"error":"destino"}'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', x.endpoint, 'p256dh', x.p256dh, 'auth', x.auth)), '[]') into s
    from jornadas.suscripcion x join jornadas.cuenta y on y.id = x.cuenta_id
   where not y.bloqueada and case destino when 'todos' then true
     when 'anfitriones' then y.pasadas_anfitrion > 0 or exists (select 1 from jornadas.comensal m where m.cuenta_id = y.id and m.anfitrion)
     when 'uno' then y.id = jg_srv_mensaje.id else y.id = c.id end;
  quien := case destino when 'uno' then (select y.nombre from jornadas.cuenta y where y.id = jg_srv_mensaje.id) else destino end;
  if destino <> 'yo' then
    insert into jornadas.mensaje (titulo, texto, destino, moviles) values (jornadas.limpio(jg_srv_mensaje.titulo), jornadas.limpio(jg_srv_mensaje.texto), coalesce(quien, '?'), jsonb_array_length(s));
  end if;
  return jsonb_build_object('moviles', s);
end $$;

notify pgrst, 'reload schema';
commit;
