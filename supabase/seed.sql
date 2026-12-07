-- Datos base: negocios, socios, % de participación, cuentas
-- Pensado para ejecutarse una sola vez al inicializar la base.

insert into negocios (codigo, nombre, estado) values
  ('HYDREX', 'HYDREX', 'activo'),
  ('HARDTECH', 'HARDTECH', 'activo'),
  ('HANGARC', 'HANGARC', 'en_desarrollo'),
  ('VIRTUALWAITER', 'VirtualWaiter', 'en_desarrollo'),
  ('STGL', 'STGL (general)', 'activo')
on conflict (codigo) do nothing;

insert into socios (nombre, email, rol)
values ('Tomás Garcés', 'tomasgarcesmejia@gmail.com', 'superadmin')
on conflict (email) do update set nombre = excluded.nombre, rol = excluded.rol;

insert into socios (nombre, email, rol)
values ('Samuel López', 'samuel.lopez.gomez@hotmail.com', 'superadmin')
on conflict (email) do update set nombre = excluded.nombre, rol = excluded.rol;

insert into socios (nombre, email, rol)
values ('Santiago Escobar', 'santiago.escobar857@gmail.com', 'usuario_normal')
on conflict (email) do update set nombre = excluded.nombre, rol = excluded.rol;

insert into socios_participacion (negocio_id, socio_id, porcentaje)
select n.id, s.id, v.porcentaje
from (values
  ('HYDREX', 'Tomás Garcés', 50),
  ('HYDREX', 'Samuel López', 50),
  ('HARDTECH', 'Tomás Garcés', 50),
  ('HARDTECH', 'Samuel López', 50),
  ('HANGARC', 'Tomás Garcés', 50),
  ('HANGARC', 'Samuel López', 50),
  ('VIRTUALWAITER', 'Tomás Garcés', 30),
  ('VIRTUALWAITER', 'Santiago Escobar', 30),
  ('VIRTUALWAITER', 'Samuel López', 40)
) as v(negocio_codigo, socio_nombre, porcentaje)
join negocios n on n.codigo = v.negocio_codigo
join socios s on s.nombre = v.socio_nombre
on conflict (negocio_id, socio_id) do update set porcentaje = excluded.porcentaje;

insert into correos_autorizados (email, rol, socio_id, negocios_codigos)
select 'santiago.escobar857@gmail.com', 'usuario_normal', s.id, array['VIRTUALWAITER']
from socios s where s.email = 'santiago.escobar857@gmail.com'
on conflict (email) do update
set rol = excluded.rol, socio_id = excluded.socio_id, negocios_codigos = excluded.negocios_codigos;

insert into correos_autorizados (email, rol, socio_id, negocios_codigos)
values
  ('stglsas@hotmail.com', 'superadmin', null, '{}'),
  ('tomasgarcesmejia@gmail.com', 'superadmin',
    (select id from socios where nombre = 'Tomás Garcés' limit 1), '{}'),
  ('samuel.lopez.gomez@hotmail.com', 'superadmin',
    (select id from socios where nombre = 'Samuel López' limit 1), '{}')
on conflict (email) do update
set rol = excluded.rol, socio_id = coalesce(excluded.socio_id, correos_autorizados.socio_id);

insert into cuentas_bancarias (nombre, tipo, descripcion) values
  ('Bold', 'bold', 'Recibe ventas de HYDREX: Shopify, Mercado Libre, Rappi, distribuidores, ventas en persona.'),
  ('Bancolombia General', 'bancaria', 'Compartida entre HANGARC, VirtualWaiter y posibles gastos de STGL.');
