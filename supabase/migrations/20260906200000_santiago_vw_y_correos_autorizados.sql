-- Tercer socio VirtualWaiter (Santiago) + allowlist Fase 10

insert into public.socios (nombre, email, rol)
values ('Santiago Escobar', 'santiago.escobar857@gmail.com', 'usuario_normal')
on conflict (email) do update
set nombre = excluded.nombre,
    rol = excluded.rol;

-- Reemplazo atómico de % VW (evita disparar el trigger a mitad de camino)
delete from public.socios_participacion
where negocio_id = (select id from public.negocios where codigo = 'VIRTUALWAITER');

insert into public.socios_participacion (negocio_id, socio_id, porcentaje)
select n.id, s.id, v.porcentaje
from (values
  ('Tomás Garcés', 30::numeric),
  ('Santiago Escobar', 30::numeric),
  ('Samuel López', 40::numeric)
) as v(socio_nombre, porcentaje)
join public.negocios n on n.codigo = 'VIRTUALWAITER'
join public.socios s on s.nombre = v.socio_nombre;

create table if not exists public.correos_autorizados (
  email text primary key,
  rol public.rol_usuario not null default 'usuario_normal',
  socio_id uuid references public.socios(id) on delete set null,
  negocios_codigos text[] not null default '{}',
  created_at timestamptz not null default now(),
  constraint correos_autorizados_email_lower check (email = lower(email))
);

comment on table public.correos_autorizados is
  'Allowlist de correos que pueden iniciar sesión. Al primer login se materializa en usuarios_roles.';

alter table public.correos_autorizados enable row level security;

create policy "correos_autorizados_select_superadmin"
  on public.correos_autorizados for select to authenticated
  using (public.is_superadmin());

create policy "correos_autorizados_write_superadmin"
  on public.correos_autorizados for all to authenticated
  using (public.is_superadmin())
  with check (public.is_superadmin());

-- Service role / seeds: Santiago solo VW. Cuenta org STGL como superadmin total.
insert into public.correos_autorizados (email, rol, socio_id, negocios_codigos)
select
  'santiago.escobar857@gmail.com',
  'usuario_normal'::public.rol_usuario,
  s.id,
  array['VIRTUALWAITER']::text[]
from public.socios s
where s.email = 'santiago.escobar857@gmail.com'
on conflict (email) do update
set rol = excluded.rol,
    socio_id = excluded.socio_id,
    negocios_codigos = excluded.negocios_codigos;

insert into public.correos_autorizados (email, rol, socio_id, negocios_codigos)
values
  ('stglsas@hotmail.com', 'superadmin', null, '{}'),
  ('tomas.garces@eia.edu.co', 'superadmin',
    (select id from public.socios where nombre = 'Tomás Garcés' limit 1),
    '{}')
on conflict (email) do update
set rol = excluded.rol,
    socio_id = coalesce(excluded.socio_id, public.correos_autorizados.socio_id);
