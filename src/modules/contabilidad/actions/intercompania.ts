'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import {
  allowedNegocioIdsOrThrow,
  assertNegocioAccess,
  requireSessionAccess,
} from '@/lib/auth/access'
import type { MovimientoIntercompania, MovimientoIntercompaniaInput } from '../types'

function mapMovimiento(row: Record<string, unknown>): MovimientoIntercompania {
  const origen = row.negocio_origen as { codigo: string; nombre: string } | null
  const destino = row.negocio_destino as { codigo: string; nombre: string } | null

  return {
    id: row.id as string,
    negocio_origen_id: row.negocio_origen_id as string,
    negocio_destino_id: row.negocio_destino_id as string,
    monto: Number(row.monto),
    fecha: row.fecha as string,
    concepto: row.concepto as string,
    observaciones: (row.observaciones as string | null) ?? null,
    estado: (row.estado as MovimientoIntercompania['estado']) ?? 'pendiente',
    negocio_origen: origen ?? undefined,
    negocio_destino: destino ?? undefined,
  }
}

export async function getMovimientosIntercompania(): Promise<MovimientoIntercompania[]> {
  const access = await requireSessionAccess()
  const scope = allowedNegocioIdsOrThrow(access)
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('movimientos_intercompania')
    .select(
      '*, negocio_origen:negocios!movimientos_intercompania_negocio_origen_id_fkey(codigo, nombre), negocio_destino:negocios!movimientos_intercompania_negocio_destino_id_fkey(codigo, nombre)'
    )
    .order('fecha', { ascending: false })

  if (error) throw new Error(error.message)
  const rows = (data ?? []).map(mapMovimiento)
  if (scope === 'all') return rows
  const allowed = new Set(scope)
  return rows.filter(
    (m) => allowed.has(m.negocio_origen_id) || allowed.has(m.negocio_destino_id)
  )
}

export async function createMovimientoIntercompania(
  input: MovimientoIntercompaniaInput
): Promise<MovimientoIntercompania> {
  if (input.negocio_origen_id === input.negocio_destino_id) {
    throw new Error('El negocio origen y destino deben ser distintos')
  }
  await assertNegocioAccess(input.negocio_origen_id)
  await assertNegocioAccess(input.negocio_destino_id)

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('movimientos_intercompania')
    .insert({
      negocio_origen_id: input.negocio_origen_id,
      negocio_destino_id: input.negocio_destino_id,
      monto: input.monto,
      fecha: input.fecha,
      concepto: input.concepto,
      observaciones: input.observaciones ?? null,
      estado: 'pendiente',
    })
    .select(
      '*, negocio_origen:negocios!movimientos_intercompania_negocio_origen_id_fkey(codigo, nombre), negocio_destino:negocios!movimientos_intercompania_negocio_destino_id_fkey(codigo, nombre)'
    )
    .single()

  if (error) throw new Error(error.message)
  return mapMovimiento(data)
}

export async function marcarIntercompaniaSaldado(
  id: string
): Promise<MovimientoIntercompania> {
  const supabase = createAdminClient()
  const { data: existing, error: findError } = await supabase
    .from('movimientos_intercompania')
    .select('negocio_origen_id, negocio_destino_id')
    .eq('id', id)
    .maybeSingle()
  if (findError) throw new Error(findError.message)
  if (!existing) throw new Error('Movimiento no encontrado.')
  await assertNegocioAccess(existing.negocio_origen_id as string)
  await assertNegocioAccess(existing.negocio_destino_id as string)

  const { data, error } = await supabase
    .from('movimientos_intercompania')
    .update({ estado: 'saldado' })
    .eq('id', id)
    .select(
      '*, negocio_origen:negocios!movimientos_intercompania_negocio_origen_id_fkey(codigo, nombre), negocio_destino:negocios!movimientos_intercompania_negocio_destino_id_fkey(codigo, nombre)'
    )
    .single()

  if (error) throw new Error(error.message)
  return mapMovimiento(data)
}
