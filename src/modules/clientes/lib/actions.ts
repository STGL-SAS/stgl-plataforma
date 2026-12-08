'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import {
  allowedNegocioIdsOrThrow,
  assertNegocioAccess,
  requireSessionAccess,
} from '@/lib/auth/access'
import { CLIENTES_NEGOCIO_CODIGOS } from './constants'

export async function getNegociosConClientes() {
  const access = await requireSessionAccess()
  const scope = allowedNegocioIdsOrThrow(access)
  const supabase = createAdminClient()
  let query = supabase
    .from('negocios')
    .select('id, codigo, nombre')
    .in('codigo', [...CLIENTES_NEGOCIO_CODIGOS])
    .order('codigo')
  if (scope !== 'all') query = query.in('id', scope)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getClientesByNegocio(negocioId: string) {
  await assertNegocioAccess(negocioId)
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('clientes')
    .select('*')
    .eq('negocio_id', negocioId)
    .order('nombre')
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function upsertClienteNegocio(input: {
  id?: string
  negocio_id: string
  nombre: string
  contacto?: Record<string, unknown>
  notas?: string | null
}): Promise<string> {
  await assertNegocioAccess(input.negocio_id)
  const supabase = createAdminClient()
  const row = {
    negocio_id: input.negocio_id,
    nombre: input.nombre.trim(),
    contacto: input.contacto ?? {},
    notas: input.notas ?? null,
  }
  if (input.id) {
    const { data: existing, error: findError } = await supabase
      .from('clientes')
      .select('negocio_id')
      .eq('id', input.id)
      .maybeSingle()
    if (findError) throw new Error(findError.message)
    if (!existing) throw new Error('Cliente no encontrado.')
    await assertNegocioAccess(existing.negocio_id as string)

    const { error } = await supabase.from('clientes').update(row).eq('id', input.id)
    if (error) throw new Error(error.message)
    return input.id
  }
  const { data, error } = await supabase.from('clientes').insert(row).select('id').single()
  if (error) throw new Error(error.message)
  return data.id as string
}

export async function deleteClienteNegocio(id: string) {
  const supabase = createAdminClient()
  const { data: existing, error: findError } = await supabase
    .from('clientes')
    .select('negocio_id')
    .eq('id', id)
    .maybeSingle()
  if (findError) throw new Error(findError.message)
  if (!existing?.negocio_id) throw new Error('Cliente no encontrado.')
  await assertNegocioAccess(existing.negocio_id as string)

  const { error } = await supabase.from('clientes').delete().eq('id', id)
  if (error) throw new Error(error.message)
}
