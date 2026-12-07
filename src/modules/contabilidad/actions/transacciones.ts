'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import {
  allowedNegocioIdsOrThrow,
  assertNegocioAccess,
  requireSessionAccess,
} from '@/lib/auth/access'
import type {
  CuentaBancaria,
  Negocio,
  Socio,
  Transaccion,
  TransaccionFiltros,
  TransaccionManualInput,
} from '../types'

function mapTransaccion(row: Record<string, unknown>): Transaccion {
  const negocio = row.negocios as { codigo: string; nombre: string } | null
  return {
    id: row.id as string,
    negocio_id: row.negocio_id as string,
    cuenta_id: (row.cuenta_id as string | null) ?? null,
    tipo: row.tipo as Transaccion['tipo'],
    categoria: (row.categoria as string | null) ?? null,
    monto: Number(row.monto),
    fecha: row.fecha as string,
    estado: row.estado as Transaccion['estado'],
    origen: row.origen as Transaccion['origen'],
    nombre_original: (row.nombre_original as string | null) ?? null,
    nombre_interno: (row.nombre_interno as string | null) ?? null,
    observaciones: (row.observaciones as string | null) ?? null,
    origen_referencia_id: (row.origen_referencia_id as string | null) ?? null,
    created_at: row.created_at as string,
    negocio: negocio ?? undefined,
  }
}

export async function getNegocios(): Promise<Negocio[]> {
  const access = await requireSessionAccess()
  const scope = allowedNegocioIdsOrThrow(access)
  const supabase = createAdminClient()
  let query = supabase.from('negocios').select('id, codigo, nombre').order('codigo')
  if (scope !== 'all') query = query.in('id', scope)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getCuentasBancarias(): Promise<CuentaBancaria[]> {
  await requireSessionAccess()
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('cuentas_bancarias')
    .select('id, nombre, tipo')
    .order('nombre')

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getSocios(): Promise<Socio[]> {
  await requireSessionAccess()
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('socios')
    .select('id, nombre')
    .order('nombre')

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getCategoriasSugeridas(): Promise<string[]> {
  const access = await requireSessionAccess()
  const scope = allowedNegocioIdsOrThrow(access)
  const supabase = createAdminClient()
  let query = supabase
    .from('transacciones')
    .select('categoria')
    .not('categoria', 'is', null)
    .order('categoria')
  if (scope !== 'all') query = query.in('negocio_id', scope)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const unicas = [...new Set((data ?? []).map((r) => r.categoria as string))]
  return unicas.filter(Boolean)
}

export async function getTransacciones(
  filtros: TransaccionFiltros = {}
): Promise<Transaccion[]> {
  const access = await requireSessionAccess()
  const scope = allowedNegocioIdsOrThrow(access)
  const supabase = createAdminClient()
  let query = supabase
    .from('transacciones')
    .select('*, negocios(codigo, nombre)')
    .order('fecha', { ascending: false })
    .order('created_at', { ascending: false })

  if (filtros.estado) query = query.eq('estado', filtros.estado)
  if (filtros.negocio_id) {
    await assertNegocioAccess(filtros.negocio_id)
    query = query.eq('negocio_id', filtros.negocio_id)
  } else if (scope !== 'all') {
    query = query.in('negocio_id', scope)
  }
  if (filtros.categoria) query = query.eq('categoria', filtros.categoria)
  if (filtros.fecha_desde) query = query.gte('fecha', filtros.fecha_desde)
  if (filtros.fecha_hasta) query = query.lte('fecha', filtros.fecha_hasta)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []).map(mapTransaccion)
}

export async function getBoldPendientes(): Promise<Transaccion[]> {
  const access = await requireSessionAccess()
  const scope = allowedNegocioIdsOrThrow(access)
  const supabase = createAdminClient()
  let query = supabase
    .from('transacciones')
    .select('*, negocios(codigo, nombre)')
    .eq('origen', 'bold')
    .eq('estado', 'pendiente_revision')
    .order('fecha', { ascending: true })
  if (scope !== 'all') query = query.in('negocio_id', scope)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []).map(mapTransaccion)
}

export async function createTransaccionManual(
  input: TransaccionManualInput
): Promise<Transaccion> {
  await assertNegocioAccess(input.negocio_id)
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('transacciones')
    .insert({
      negocio_id: input.negocio_id,
      cuenta_id: input.cuenta_id,
      tipo: input.tipo,
      categoria: input.categoria,
      monto: input.monto,
      fecha: input.fecha,
      nombre_interno: input.nombre_interno,
      observaciones: input.observaciones ?? null,
      estado: 'clasificada',
      origen: 'manual',
    })
    .select('*, negocios(codigo, nombre)')
    .single()

  if (error) throw new Error(error.message)
  return mapTransaccion(data)
}

export async function clasificarTransaccionBold(
  id: string,
  nombre_interno: string,
  categoria: string,
  observaciones?: string
): Promise<Transaccion> {
  const supabase = createAdminClient()
  const { data: existing, error: findError } = await supabase
    .from('transacciones')
    .select('negocio_id')
    .eq('id', id)
    .eq('origen', 'bold')
    .maybeSingle()
  if (findError) throw new Error(findError.message)
  if (!existing?.negocio_id) throw new Error('Transacción no encontrada.')
  await assertNegocioAccess(existing.negocio_id as string)

  const { data, error } = await supabase
    .from('transacciones')
    .update({
      nombre_interno,
      categoria,
      observaciones: observaciones ?? null,
      estado: 'clasificada',
    })
    .eq('id', id)
    .eq('origen', 'bold')
    .select('*, negocios(codigo, nombre)')
    .single()

  if (error) throw new Error(error.message)
  return mapTransaccion(data)
}
