-- Alinear v_utilidad_hardtech con getUtilidadHardtechCalculada (anual/12)
-- + catálogo semilla de gastos fijos por negocio (idempotente)

create or replace view public.v_utilidad_hardtech as
with ventas_cerradas as (
  select
    v.id,
    coalesce(v.valor_venta_final, 0) + coalesce(v.propina, 0) as ingreso,
    coalesce((
      select sum(c.monto_cop_equivalente)
      from public.hardtech_compras c
      where c.venta_id = v.id and c.agrupada_con is null
    ), 0) as costo_compras,
    coalesce((
      select sum(g.monto_cop_equivalente)
      from public.hardtech_gastos_extra g
      where g.venta_id = v.id
    ), 0) as costo_gastos,
    coalesce(v.comision_terceros_monto, 0) as comision_monto,
    coalesce(v.comision_terceros_pct, 0) as comision_pct
  from public.hardtech_ventas v
  where v.estado = 'cerrada'
),
ventas_ganancia as (
  select
    ingreso,
    costo_compras + costo_gastos as costo_total,
    ingreso - (costo_compras + costo_gastos) as ganancia,
    case
      when comision_monto > 0 then comision_monto
      when comision_pct > 0 and (ingreso - (costo_compras + costo_gastos)) > 0
        then (ingreso - (costo_compras + costo_gastos)) * comision_pct
      else 0
    end as comision
  from ventas_cerradas
),
mant_ganancia as (
  select
    coalesce(sum(
      coalesce(anticipo_monto, 0) + coalesce(pago_final_monto, 0)
      - coalesce(honorarios_monto, 0)
      - coalesce(insumos_monto, 0)
      - coalesce(domicilio_monto, 0)
    ), 0) as total
  from public.hardtech_mantenimientos
),
gastos_ht as (
  select
    coalesce((
      select sum(
        case
          when gf.periodicidad = 'anual' then gf.monto / 12.0
          else gf.monto
        end
      )
      from public.gastos_fijos gf
      join public.negocios n on n.id = gf.negocio_id
      where n.codigo = 'HARDTECH' and gf.activo is not false
    ), 0) as fijos,
    coalesce((
      select sum(go.monto)
      from public.gastos_ocasionales go
      join public.negocios n on n.id = go.negocio_id
      where n.codigo = 'HARDTECH'
    ), 0) as ocasionales
)
select
  coalesce((select sum(ganancia - comision) from ventas_ganancia), 0)
  + coalesce((select total from mant_ganancia), 0)
  - (select fijos from gastos_ht)
  - (select ocasionales from gastos_ht)
  as utilidad_neta;

comment on view public.v_utilidad_hardtech is
  'Utilidad neta HARDTECH: ventas cerradas + mantenimientos − gastos fijos (anual/12) y ocasionales.';

-- Seeds de gastos fijos por negocio (no duplica si ya existe el mismo concepto)
insert into public.gastos_fijos (negocio_id, concepto, monto, periodicidad)
select n.id, v.concepto, v.monto, v.periodicidad
from public.negocios n
cross join (
  values
    ('HARDTECH', 'Herramientas / consumibles (estimado mensual)', 50000::numeric, 'mensual'),
    ('HARDTECH', 'Suscripciones / software', 30000::numeric, 'mensual'),
    ('HANGARC', 'Hosting / dominio', 25000::numeric, 'mensual'),
    ('HANGARC', 'Seguros / permisos (prorrateado)', 40000::numeric, 'mensual'),
    ('VIRTUALWAITER', 'Hosting / infraestructura', 80000::numeric, 'mensual'),
    ('VIRTUALWAITER', 'Servicios cloud / APIs', 50000::numeric, 'mensual'),
    ('STGL', 'Contabilidad / legal (estimado)', 100000::numeric, 'mensual'),
    ('STGL', 'Marca / administración compartida', 50000::numeric, 'mensual')
) as v(codigo, concepto, monto, periodicidad)
where n.codigo = v.codigo
  and not exists (
    select 1
    from public.gastos_fijos gf
    where gf.negocio_id = n.id
      and lower(gf.concepto) = lower(v.concepto)
  );
