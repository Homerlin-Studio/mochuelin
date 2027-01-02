-- Mochuelín: cada plato dice qué es (croquetas, ensalada, pollo…) y en una jornada no puede haber dos iguales.
-- Sustituye a los ingredientes principales (014), que se quitan. Se puede ejecutar más de una vez. Necesita 013.
-- Los platos ya apuntados se respetan, aunque se repitan entre ellos.
begin;
alter table jornadas.plato add column if not exists clase text check (char_length(clase) between 1 and 30);

-- Para comparar: sin tildes, mayúsculas ni plurales. Igual que «clave» en js/clases.js.
create or replace function jornadas.raiz(t text) returns text language sql immutable set search_path = '' as $$
  select ' ' || coalesce(string_agg(case when length(w) < 4 then w else
      regexp_replace(regexp_replace(regexp_replace(w, '([^aeiou])es$|s$', '\1'), '([^aeiou])e$', '\1'), 'z$', 'c') end, ' ' order by o), '') || ' '
    from regexp_split_to_table(translate(lower(t), 'áéíóúàèìòùäëïöüâêîôûñç', 'aeiouaeiouaeiouaeiounc'), '[^a-z0-9]+') with ordinality x(w, o) where w <> ''
$$;

-- Clases conocidas y las palabras que las delatan. Es la lista de js/clases.js.
create table if not exists jornadas.clases (clase text not null, clave text primary key);
revoke all on jornadas.clases from public, anon, authenticated;
alter table jornadas.clases enable row level security;
delete from jornadas.clases where clave is not null;
insert into jornadas.clases select v.clase, jornadas.raiz(p) from (values
    ('Croquetas', 'Croquetas,croqueton'),
    ('Tortilla', 'Tortilla,tortillita'),
    ('Ensalada', 'Ensalada,ensaladilla'),
    ('Arroz', 'Arroz,paella,risotto,arroces'),
    ('Pasta', 'Pasta,espagueti,spaghetti,macarron,lasana,canelon,ravioli,noqui,gnocchi,tallarin,fideua,noodle,carbonara'),
    ('Pizza', 'Pizza,focaccia'),
    ('Pollo', 'Pollo,pollito,alitas'),
    ('Ternera', 'Ternera,vaca,buey,entrecot,chuleton,roast beef'),
    ('Cerdo', 'Cerdo,cochinillo,lechon,costilla,secreto iberico,presa iberica,pluma iberica'),
    ('Bacalao', 'Bacalao'),
    ('Salmón', 'Salmón'),
    ('Gambas', 'Gambas,gambon,langostino,carabinero'),
    ('Guiso', 'Guiso,estofado,cocido,potaje,fabada,callo'),
    ('Hamburguesa', 'Hamburguesa,burger'),
    ('Tosta', 'Tosta,tostada,montadito,pintxo,pincho,canape,bruschetta'),
    ('Empanada', 'Empanada,empanadilla'),
    ('Quiche', 'Quiche'),
    ('Sopa', 'Sopa,caldo,ramen'),
    ('Crema', 'Crema,pure,vichyssoise'),
    ('Gazpacho', 'Gazpacho,salmorejo'),
    ('Ajoblanco', 'Ajoblanco'),
    ('Curry', 'Curry'),
    ('Albóndigas', 'Albóndigas'),
    ('Tacos', 'Tacos,fajita,burrito,quesadilla,nacho,enchilada'),
    ('Gyozas', 'Gyozas,dumpling,dim sum,wonton'),
    ('Bao', 'Bao'),
    ('Sushi', 'Sushi,maki,nigiri'),
    ('Ceviche', 'Ceviche,tiradito'),
    ('Tartar', 'Tartar,tartare,steak tartar'),
    ('Carpaccio', 'Carpaccio'),
    ('Brochetas', 'Brochetas,pincho moruno'),
    ('Gildas', 'Gildas'),
    ('Falafel', 'Falafel'),
    ('Hummus', 'Hummus,humus'),
    ('Guacamole', 'Guacamole'),
    ('Fondue', 'Fondue,raclette'),
    ('Carrillera', 'Carrillera'),
    ('Solomillo', 'Solomillo'),
    ('Rabo de toro', 'Rabo de toro'),
    ('Cordero', 'Cordero,lechazo,cabrito'),
    ('Pato', 'Pato,magret,confit'),
    ('Pavo', 'Pavo'),
    ('Conejo', 'Conejo'),
    ('Jamón', 'Jamón'),
    ('Chorizo', 'Chorizo'),
    ('Morcilla', 'Morcilla'),
    ('Salchichas', 'Salchichas'),
    ('Atún', 'Atún,bonito,marmitako'),
    ('Merluza', 'Merluza'),
    ('Lubina', 'Lubina'),
    ('Dorada', 'Dorada'),
    ('Rape', 'Rape'),
    ('Trucha', 'Trucha'),
    ('Anchoas', 'Anchoas,boquerones'),
    ('Sardinas', 'Sardinas'),
    ('Pulpo', 'Pulpo'),
    ('Calamares', 'Calamares,chipiron'),
    ('Sepia', 'Sepia'),
    ('Mejillones', 'Mejillones,tigres'),
    ('Almejas', 'Almejas'),
    ('Vieiras', 'Vieiras,zamburina'),
    ('Ostras', 'Ostras'),
    ('Cangrejo', 'Cangrejo,txangurro,centollo'),
    ('Huevos', 'Huevos'),
    ('Patatas', 'Patatas,patatas bravas'),
    ('Queso', 'Queso,provolone,burrata,camembert'),
    ('Setas', 'Setas,champinon,boletus'),
    ('Garbanzos', 'Garbanzos'),
    ('Lentejas', 'Lentejas'),
    ('Alubias', 'Alubias,judias'),
    ('Tomate', 'Tomate'),
    ('Berenjena', 'Berenjena,musaka,moussaka'),
    ('Calabacín', 'Calabacín'),
    ('Calabaza', 'Calabaza'),
    ('Pimientos', 'Pimientos'),
    ('Brócoli', 'Brócoli'),
    ('Coliflor', 'Coliflor'),
    ('Espárragos', 'Espárragos'),
    ('Alcachofas', 'Alcachofas'),
    ('Espinacas', 'Espinacas'),
    ('Puerros', 'Puerros'),
    ('Pisto', 'Pisto,ratatouille'),
    ('Aguacate', 'Aguacate'),
    ('Migas', 'Migas'),
    ('Tarta', 'Tarta,cheesecake,pastel'),
    ('Flan', 'Flan'),
    ('Helado', 'Helado,sorbete,granizado'),
    ('Brownie', 'Brownie'),
    ('Coulant', 'Coulant'),
    ('Fruta', 'Fruta,macedonia'),
    ('Tiramisú', 'Tiramisú'),
    ('Mousse', 'Mousse'),
    ('Natillas', 'Natillas'),
    ('Arroz con leche', 'Arroz con leche'),
    ('Torrijas', 'Torrijas'),
    ('Galletas', 'Galletas,cookie'),
    ('Bizcocho', 'Bizcocho,magdalena,muffin,cupcake'),
    ('Crepes', 'Crepes,creps,tortitas,filloa'),
    ('Hojaldre', 'Hojaldre,milhojas'),
    ('Chocolate', 'Chocolate'),
    ('Trufas', 'Trufas'),
    ('Churros', 'Churros'),
    ('Buñuelos', 'Buñuelos'),
    ('Rosquillas', 'Rosquillas,donut'),
    ('Gofres', 'Gofres'),
    ('Panna cotta', 'Panna cotta'),
    ('Crema catalana', 'Crema catalana'),
    ('Yogur', 'Yogur'),
    ('Cuajada', 'Cuajada'),
    ('Gelatina', 'Gelatina'),
    ('Fresas', 'Fresas'),
    ('Piña', 'Piña'),
    ('Manzana', 'Manzana'),
    ('Peras', 'Peras'),
    ('Melocotón', 'Melocotón'),
    ('Mango', 'Mango'),
    ('Naranja', 'Naranja'),
    ('Limón', 'Limón'),
    ('Plátano', 'Plátano'),
    ('Sandía', 'Sandía'),
    ('Melón', 'Melón')
  ) v(clase, palabras), unnest(string_to_array(v.palabras, ',')) p on conflict do nothing;

-- La que antes aparece en un texto: «Croquetas de pollo» son croquetas
create or replace function jornadas.clase_conocida(t text) returns text language sql stable set search_path = '' as $$
  select c.clase from jornadas.clases c where strpos(jornadas.raiz(t), c.clave) > 0 order by strpos(jornadas.raiz(t), c.clave), length(c.clave) desc limit 1
$$;
-- Lo escrito a mano: una clase conocida o, si no, lo que va antes de «de», «con»…
create or replace function jornadas.clase_de(t text) returns text language sql stable set search_path = '' as $$
  select case when btrim(jornadas.raiz(n)) <> '' then coalesce(jornadas.clase_conocida(n), upper(left(s, 1)) || substr(s, 2)) end
    from (select n, btrim(left(regexp_replace(n, ' (de|del|con|al|a|en|sobre|y|sin) .*$', '', 'i'), 30)) s from (select btrim(regexp_replace(t, '\s+', ' ', 'g')) n) a) b
$$;
-- Qué clase repetiría este plato, o nada. Mira lo elegido y lo que dice el nombre; lo que ese plato ya llevaba se respeta.
-- Al guardar se llama con la jornada bloqueada: dos personas a la vez no pueden coger la misma.
create or replace function jornadas.repetida(jornada uuid, clase text, titulo text, plato uuid default null) returns text language sql stable set search_path = '' as $$
  select v.c from (select 1 o, jornadas.clase_de(repetida.clase) c, p.clase antes from (select 1) u left join jornadas.plato p on p.id = repetida.plato
      union all select 2, jornadas.clase_conocida(repetida.titulo), jornadas.clase_conocida(p.titulo) from (select 1) u left join jornadas.plato p on p.id = repetida.plato) v
   where v.c is not null and jornadas.raiz(v.c) is distinct from jornadas.raiz(v.antes)
     and (v.o = 1 or jornadas.raiz(v.c) is distinct from jornadas.raiz(jornadas.clase_de(repetida.clase)))
     and exists (select 1 from jornadas.plato q where q.jornada_id = repetida.jornada and q.id is distinct from repetida.plato and jornadas.raiz(q.clase) = jornadas.raiz(v.c))
   order by v.o limit 1
$$;
-- Lo pregunta el móvil al elegir. La lista de lo que hay no sale nunca de aquí: daría pistas.
create or replace function public.jg_repetida(codigo text, token text, clase text, titulo text, plato uuid default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare j jornadas.jornada; yo jornadas.comensal;
begin
  select * into j from jornadas.jornada x where x.codigo = lower(jg_repetida.codigo);
  if not found then perform jornadas.falla('No encontramos esa jornada.'); end if;
  yo := jornadas.quien(j.id, token);
  if yo.id is null then perform jornadas.falla('Tu móvil ya no está vinculado a esta jornada.'); end if;
  return jsonb_build_object('repetida', jornadas.repetida(j.id, jg_repetida.clase, jg_repetida.titulo, (select p.id from jornadas.plato p where p.id = jg_repetida.plato and p.comensal_id = yo.id)));
end $$;

-- Los platos ya apuntados en jornadas sin cerrar, por su título
update jornadas.plato p set clase = jornadas.clase_conocida(p.titulo) from jornadas.jornada j where j.id = p.jornada_id and j.estado in ('abierta', 'cerrada') and p.clase is null;

create or replace function jornadas.vista(j jornadas.jornada, yo jornadas.comensal) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'codigo', j.codigo, 'nombre', j.nombre, 'fecha', j.fecha, 'lugar', j.lugar, 'mapa', j.mapa,
    'autoria', j.autoria, 'votaciones', j.votaciones, 'votos_anonimos', j.votos_anonimos,
    'un_plato', j.un_plato, 'orden_modo', j.orden_modo, 'estado', j.estado,
    'plantilla', j.plantilla, 'formato', j.formato, 'playlist', j.playlist,
    'plato_actual', j.plato_actual, 'votando', j.votando, 'rev', j.rev, 
    'con_clases', true,
    'yo', yo.id,
    'comensales', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'nombre', c.nombre, 'anfitrion', c.anfitrion, 'color', c.color, 'avatar', jornadas.avatar_de(c.cuenta_id, c.id),
        'vinculado', c.token_hash is not null or c.cuenta_id is not null,
        -- con «Sorpresa al final» cada móvil recibe solo sus platos: saber quién acaba de traer uno delata al autor
        'platos', case when c.id = yo.id or j.autoria = 'nombre' or j.estado = 'terminada' then (select count(*) from jornadas.plato p where p.comensal_id = c.id) end
      ) order by c.anfitrion desc, c.creado, c.nombre), '[]') from jornadas.comensal c where c.jornada_id = j.id),
    'recordar', case when yo.anfitrion then jsonb_build_object('ultimo', jornadas.ultimo_recordatorio(j.id), 'faltan', cardinality(jornadas.sin_plato(j.id))) end,
    'con_plato', (select count(distinct p.comensal_id) from jornadas.plato p where p.jornada_id = j.id),
    'platos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'tipo', p.tipo, 'titulo', p.titulo, 'como_comer', p.como_comer, 
        'clase', case when p.comensal_id = yo.id then p.clase end,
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
  ) || jornadas.recuerdo_de(j, yo) || jornadas.avisos_de(j, yo) || jornadas.alergias_de(j, yo)
$$;

create or replace function public.jg_accion(codigo text, token text, accion text, datos jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  j jornadas.jornada; yo jornadas.comensal; p jornadas.plato; c jornadas.comensal;
  s text; f uuid; k int; ids uuid[]; pet text; cl text; re text;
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
    cl := jornadas.clase_de(datos->>'clase');
    if jornadas.limpio(datos->>'titulo') is null then perform jornadas.falla('Tu plato necesita un nombre.'); end if;
    if datos->>'id' is not null then
      select * into p from jornadas.plato x where x.id = (datos->>'id')::uuid and x.jornada_id = j.id and x.comensal_id = yo.id;
      if p.id is null then perform jornadas.falla('Ese plato no es tuyo.'); end if;
      re := jornadas.repetida(j.id, datos->>'clase', datos->>'titulo', p.id);
      if re is not null then perform jornadas.falla('Ya hay «' || re || '» en esta jornada. Elige otro plato.'); end if;
      update jornadas.plato x set tipo = datos->>'tipo', titulo = jornadas.limpio(datos->>'titulo'),
        clase = coalesce(cl, x.clase),
        como_comer = jornadas.limpio(datos->>'como_comer'), categoria = coalesce(datos->>'categoria','otro'),
        cancion = nullif(datos->'cancion', 'null'), peticion = pet,
        peticion_estado = case when pet is null then null when pet = x.peticion then x.peticion_estado else 'pendiente' end,
        peticion_respuesta = case when pet = x.peticion then x.peticion_respuesta end
      where x.id = p.id;
    else
      select count(*) into k from jornadas.plato x where x.comensal_id = yo.id;
      if j.un_plato and k >= 1 then perform jornadas.falla('En esta jornada cada comensal trae un solo plato.'); end if;
      if k >= 10 then perform jornadas.falla('¡Diez platos ya son un banquete!'); end if;
      if not datos ? 'clase' then perform jornadas.falla('Cierra Mochuelín y vuelve a abrirlo para decir qué plato es.'); end if;
      if cl is null then perform jornadas.falla('Di qué plato es.'); end if;
      re := jornadas.repetida(j.id, datos->>'clase', datos->>'titulo', p.id);
      if re is not null then perform jornadas.falla('Ya hay «' || re || '» en esta jornada. Elige otro plato.'); end if;
      insert into jornadas.plato (jornada_id, comensal_id, tipo, titulo, clase, como_comer, categoria, cancion, peticion, peticion_estado)
      values (j.id, yo.id, datos->>'tipo', jornadas.limpio(datos->>'titulo'), cl, jornadas.limpio(datos->>'como_comer'),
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

-- Fuera los ingredientes principales
drop function if exists public.jg_repetidos(text, text, text[]);
drop function if exists jornadas.ingredientes_limpios(jsonb);
drop function if exists jornadas.libre(uuid, text, uuid);
alter table jornadas.plato drop column if exists ingredientes;

revoke all on function jornadas.raiz(text), jornadas.clase_conocida(text), jornadas.clase_de(text), jornadas.repetida(uuid, text, text, uuid), jornadas.vista(jornadas.jornada, jornadas.comensal) from public, anon, authenticated;
revoke all on function public.jg_accion(text, text, text, jsonb), public.jg_repetida(text, text, text, text, uuid) from public, authenticated;
grant execute on function public.jg_accion(text, text, text, jsonb), public.jg_repetida(text, text, text, text, uuid) to anon;
notify pgrst, 'reload schema';
commit;
