-- Alinear allowlist con correos reales de Auth

update public.socios
set email = 'samuel.lopez.gomez@hotmail.com'
where nombre = 'Samuel López'
  and (email is null or email <> 'samuel.lopez.gomez@hotmail.com');

update public.socios
set email = 'tomasgarcesmejia@gmail.com'
where nombre = 'Tomás Garcés'
  and (email is null or email = 'tomas.garces@eia.edu.co');

insert into public.correos_autorizados (email, rol, socio_id, negocios_codigos)
values (
  'samuel.lopez.gomez@hotmail.com',
  'superadmin',
  (select id from public.socios where nombre = 'Samuel López' limit 1),
  '{}'
)
on conflict (email) do update
set rol = excluded.rol,
    socio_id = coalesce(excluded.socio_id, public.correos_autorizados.socio_id);

insert into public.correos_autorizados (email, rol, socio_id, negocios_codigos)
values (
  'tomasgarcesmejia@gmail.com',
  'superadmin',
  (select id from public.socios where nombre = 'Tomás Garcés' limit 1),
  '{}'
)
on conflict (email) do update
set rol = excluded.rol,
    socio_id = coalesce(excluded.socio_id, public.correos_autorizados.socio_id);

-- Dejar de autorizar el correo viejo de Tomás si nadie lo usa
delete from public.correos_autorizados
where email = 'tomas.garces@eia.edu.co';
