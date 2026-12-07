'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { assertConfigSuperadmin } from './dashboard'

export type ParticipacionRow = {
  id?: string
  negocio_id: string
  socio_id: string
  porcentaje: number
  negocio_nombre?: string
  socio_nombre?: string
}

export async function getParticipaciones(): Promise<ParticipacionRow[]> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('socios_participacion')
    .select('negocio_id, socio_id, porcentaje, negocios(nombre), socios(nombre)')
    .order('negocio_id')
  if (error) throw new Error(error.message)
  return (data ?? []).map((r) => {
    const negocios = r.negocios as { nombre: string } | { nombre: string }[] | null
    const socios = r.socios as { nombre: string } | { nombre: string }[] | null
    const neg = Array.isArray(negocios) ? negocios[0] : negocios
    const soc = Array.isArray(socios) ? socios[0] : socios
    return {
      negocio_id: r.negocio_id as string,
      socio_id: r.socio_id as string,
      porcentaje: Number(r.porcentaje),
      negocio_nombre: neg?.nombre,
      socio_nombre: soc?.nombre,
    }
  })
}

export async function upsertParticipacion(input: {
  negocio_id: string
  socio_id: string
  porcentaje: number
}) {
  await assertConfigSuperadmin()
  const supabase = createAdminClient()
  const { data: existing } = await supabase
    .from('socios_participacion')
    .select('socio_id')
    .eq('negocio_id', input.negocio_id)
    .eq('socio_id', input.socio_id)
    .maybeSingle()

  if (existing) {
    const { error } = await supabase
      .from('socios_participacion')
      .update({ porcentaje: input.porcentaje })
      .eq('negocio_id', input.negocio_id)
      .eq('socio_id', input.socio_id)
    if (error) throw new Error(error.message)
  } else {
    const { error } = await supabase.from('socios_participacion').insert({
      negocio_id: input.negocio_id,
      socio_id: input.socio_id,
      porcentaje: input.porcentaje,
    })
    if (error) throw new Error(error.message)
  }
}

/**
 * Actualiza el % de un socio y, si el negocio tiene exactamente otro socio,
 * ajusta el complementario a 100 − % (con UPDATE explícito — no upsert —
 * para no disparar el trigger de INSERT con suma incorrecta).
 */
export async function setParticipacionConComplemento(input: {
  negocio_id: string
  socio_id: string
  porcentaje: number
}): Promise<ParticipacionRow[]> {
  await assertConfigSuperadmin()
  const pct = Math.round(Number(input.porcentaje) * 100) / 100
  if (Number.isNaN(pct) || pct <= 0 || pct > 100) {
    throw new Error('El porcentaje debe ser mayor a 0 y como máximo 100.')
  }

  const supabase = createAdminClient()
  const { data: existentes, error: listError } = await supabase
    .from('socios_participacion')
    .select('negocio_id, socio_id, porcentaje')
    .eq('negocio_id', input.negocio_id)
  if (listError) throw new Error(listError.message)

  const actual = (existentes ?? []).find((r) => r.socio_id === input.socio_id)
  const otros = (existentes ?? []).filter((r) => r.socio_id !== input.socio_id)

  async function writeSelf(porcentaje: number) {
    if (actual) {
      const { error } = await supabase
        .from('socios_participacion')
        .update({ porcentaje })
        .eq('negocio_id', input.negocio_id)
        .eq('socio_id', input.socio_id)
      if (error) throw new Error(error.message)
    } else {
      const { error } = await supabase.from('socios_participacion').insert({
        negocio_id: input.negocio_id,
        socio_id: input.socio_id,
        porcentaje,
      })
      if (error) throw new Error(error.message)
    }
  }

  if (otros.length === 1) {
    if (pct >= 100) {
      throw new Error(
        'Con dos socios el porcentaje debe ser menor a 100 (el otro queda con el resto).'
      )
    }
    const complemento = Math.round((100 - pct) * 100) / 100
    if (complemento <= 0) {
      throw new Error('El otro socio quedaría en 0%. Ajusta el porcentaje.')
    }

    const otro = otros[0]
    const actualPct = actual ? Number(actual.porcentaje) : 0

    // Primero bajar quien hace subir la suma temporal, solo con UPDATE/INSERT
    if (!actual || pct > actualPct) {
      const { error: e1 } = await supabase
        .from('socios_participacion')
        .update({ porcentaje: complemento })
        .eq('negocio_id', input.negocio_id)
        .eq('socio_id', otro.socio_id)
      if (e1) throw new Error(e1.message)
      await writeSelf(pct)
    } else {
      await writeSelf(pct)
      const { error: e2 } = await supabase
        .from('socios_participacion')
        .update({ porcentaje: complemento })
        .eq('negocio_id', input.negocio_id)
        .eq('socio_id', otro.socio_id)
      if (e2) throw new Error(e2.message)
    }
  } else {
    await writeSelf(pct)
  }

  return getParticipaciones()
}

export async function deleteParticipacion(negocio_id: string, socio_id: string) {
  await assertConfigSuperadmin()
  const supabase = createAdminClient()
  const { error } = await supabase
    .from('socios_participacion')
    .delete()
    .eq('negocio_id', negocio_id)
    .eq('socio_id', socio_id)
  if (error) throw new Error(error.message)
}

export type AccesoUsuarioRow = {
  email: string
  /** activo = ya tiene cuenta Auth; pendiente = solo allowlist */
  estado: 'activo' | 'pendiente'
  user_id: string | null
  rol: 'superadmin' | 'usuario_normal'
  socio_id: string | null
  socio_nombre: string | null
  negocio_ids: string[]
}

/** @deprecated usar AccesoUsuarioRow / getAccesoUsuarios */
export type UsuarioRolRow = AccesoUsuarioRow & { user_id: string }
/** @deprecated usar AccesoUsuarioRow / getAccesoUsuarios */
export type CorreoAutorizadoRow = {
  email: string
  rol: 'superadmin' | 'usuario_normal'
  socio_id: string | null
  socio_nombre: string | null
  negocios_codigos: string[]
}

export async function getAccesoUsuarios(): Promise<AccesoUsuarioRow[]> {
  await assertConfigSuperadmin()
  const admin = createAdminClient()

  const [
    { data: allow, error: allowError },
    { data: authData, error: authError },
    { data: negocios, error: negError },
    { data: roles, error: rolesError },
  ] = await Promise.all([
    admin
      .from('correos_autorizados')
      .select('email, rol, socio_id, negocios_codigos, socios(nombre)')
      .order('email'),
    admin.auth.admin.listUsers({ perPage: 200 }),
    admin.from('negocios').select('id, codigo'),
    admin.from('usuarios_roles').select('user_id, rol, socio_id, negocios_permitidos'),
  ])

  if (allowError) throw new Error(allowError.message)
  if (authError) throw new Error(authError.message)
  if (negError) throw new Error(negError.message)
  if (rolesError) throw new Error(rolesError.message)

  const codigoToId = new Map(
    (negocios ?? []).map((n) => [(n.codigo as string).toUpperCase(), n.id as string])
  )

  const authByEmail = new Map(
    (authData.users ?? [])
      .filter((u) => u.email)
      .map((u) => [u.email!.toLowerCase(), u.id])
  )
  const roleByUserId = new Map(
    (roles ?? []).map((r) => [
      r.user_id as string,
      {
        rol: r.rol as 'superadmin' | 'usuario_normal',
        socio_id: (r.socio_id as string | null) ?? null,
        negocio_ids: (r.negocios_permitidos as string[] | null) ?? [],
      },
    ])
  )

  const fromAllowlist = (allow ?? []).map((r) => {
    const email = (r.email as string).trim().toLowerCase()
    const userId = authByEmail.get(email) ?? null
    const socios = r.socios as { nombre: string } | { nombre: string }[] | null
    const soc = Array.isArray(socios) ? socios[0] : socios
    const codigos = ((r.negocios_codigos as string[] | null) ?? []).map((c) => c.toUpperCase())
    const roleRow = userId ? roleByUserId.get(userId) : undefined

    // Prefer allowlist as source of truth; fallback to usuarios_roles ids
    let negocio_ids = codigos
      .map((c) => codigoToId.get(c))
      .filter((id): id is string => Boolean(id))
    if (negocio_ids.length === 0 && roleRow?.negocio_ids.length) {
      negocio_ids = roleRow.negocio_ids
    }

    return {
      email,
      estado: (userId ? 'activo' : 'pendiente') as 'activo' | 'pendiente',
      user_id: userId,
      rol: (r.rol as 'superadmin' | 'usuario_normal') ?? roleRow?.rol ?? 'usuario_normal',
      socio_id: (r.socio_id as string | null) ?? roleRow?.socio_id ?? null,
      socio_nombre: soc?.nombre ?? null,
      negocio_ids,
    }
  })

  // Auth users not in allowlist (edge): show as activo so se puedan autorizar/quitar
  const allowEmails = new Set(fromAllowlist.map((r) => r.email))
  const orphans = (authData.users ?? [])
    .filter((u) => u.email && !allowEmails.has(u.email.toLowerCase()))
    .map((u) => {
      const email = u.email!.toLowerCase()
      const roleRow = roleByUserId.get(u.id)
      return {
        email,
        estado: 'activo' as const,
        user_id: u.id,
        rol: roleRow?.rol ?? ('usuario_normal' as const),
        socio_id: roleRow?.socio_id ?? null,
        socio_nombre: null as string | null,
        negocio_ids: roleRow?.negocio_ids ?? [],
      }
    })

  return [...fromAllowlist, ...orphans].sort((a, b) => a.email.localeCompare(b.email))
}

export async function saveAccesoUsuario(input: {
  email: string
  user_id: string | null
  rol: 'superadmin' | 'usuario_normal'
  socio_id: string | null
  negocio_ids: string[]
}) {
  await assertConfigSuperadmin()
  const email = input.email.replace(/\s+/g, '').trim().toLowerCase()
  if (!email.includes('@')) throw new Error('Correo inválido')

  const admin = createAdminClient()
  let negocios_codigos: string[] = []
  if (input.rol !== 'superadmin' && input.negocio_ids.length > 0) {
    const { data: negocios, error } = await admin
      .from('negocios')
      .select('codigo')
      .in('id', input.negocio_ids)
    if (error) throw new Error(error.message)
    negocios_codigos = (negocios ?? []).map((n) => String(n.codigo).toUpperCase())
  }

  const { error: allowError } = await admin.from('correos_autorizados').upsert(
    {
      email,
      rol: input.rol,
      socio_id: input.socio_id || null,
      negocios_codigos: input.rol === 'superadmin' ? [] : negocios_codigos,
    },
    { onConflict: 'email' }
  )
  if (allowError) throw new Error(allowError.message)

  if (input.user_id) {
    const { error } = await admin.from('usuarios_roles').upsert(
      {
        user_id: input.user_id,
        rol: input.rol,
        socio_id: input.socio_id || null,
        negocios_permitidos: input.rol === 'superadmin' ? null : input.negocio_ids,
      },
      { onConflict: 'user_id' }
    )
    if (error) throw new Error(error.message)

    if (input.socio_id) {
      await admin.from('socios').update({ user_id: input.user_id }).eq('id', input.socio_id)
    }
  }
}

export async function deleteAccesoUsuario(input: {
  email: string
  user_id: string | null
}) {
  await assertConfigSuperadmin()
  const email = input.email.replace(/\s+/g, '').trim().toLowerCase()
  const admin = createAdminClient()

  const { error } = await admin.from('correos_autorizados').delete().eq('email', email)
  if (error) throw new Error(error.message)

  if (input.user_id) {
    await admin.from('usuarios_roles').delete().eq('user_id', input.user_id)
  }
}

/** @deprecated */
export async function getUsuariosRoles(): Promise<UsuarioRolRow[]> {
  const rows = await getAccesoUsuarios()
  return rows
    .filter((r): r is AccesoUsuarioRow & { user_id: string } => Boolean(r.user_id))
    .map((r) => ({ ...r, user_id: r.user_id! }))
}

/** @deprecated */
export async function saveUsuarioRol(input: {
  user_id: string
  rol: 'superadmin' | 'usuario_normal'
  socio_id: string | null
  negocio_ids: string[]
}) {
  const admin = createAdminClient()
  const { data } = await admin.auth.admin.getUserById(input.user_id)
  await saveAccesoUsuario({
    email: data.user?.email ?? '',
    user_id: input.user_id,
    rol: input.rol,
    socio_id: input.socio_id,
    negocio_ids: input.negocio_ids,
  })
}

/** @deprecated */
export async function getCorreosAutorizados(): Promise<CorreoAutorizadoRow[]> {
  const admin = createAdminClient()
  const { data: negocios } = await admin.from('negocios').select('id, codigo')
  const idToCodigo = new Map(
    (negocios ?? []).map((n) => [n.id as string, (n.codigo as string).toUpperCase()])
  )
  const rows = await getAccesoUsuarios()
  return rows.map((r) => ({
    email: r.email,
    rol: r.rol,
    socio_id: r.socio_id,
    socio_nombre: r.socio_nombre,
    negocios_codigos: r.negocio_ids
      .map((id) => idToCodigo.get(id))
      .filter((c): c is string => Boolean(c)),
  }))
}

/** @deprecated */
export async function saveCorreoAutorizado(input: {
  email: string
  rol: 'superadmin' | 'usuario_normal'
  socio_id: string | null
  negocios_codigos: string[]
}) {
  const admin = createAdminClient()
  const { data: negocios } = await admin
    .from('negocios')
    .select('id, codigo')
    .in(
      'codigo',
      input.negocios_codigos.map((c) => c.toUpperCase())
    )
  await saveAccesoUsuario({
    email: input.email,
    user_id: null,
    rol: input.rol,
    socio_id: input.socio_id,
    negocio_ids: (negocios ?? []).map((n) => n.id as string),
  })
}

/** @deprecated */
export async function deleteCorreoAutorizado(email: string) {
  await deleteAccesoUsuario({ email, user_id: null })
}

export async function getSociosYNegocios() {
  const supabase = createAdminClient()
  const [{ data: socios, error: e1 }, { data: negocios, error: e2 }] = await Promise.all([
    supabase.from('socios').select('id, nombre').order('nombre'),
    supabase.from('negocios').select('id, codigo, nombre').order('codigo'),
  ])
  if (e1) throw new Error(e1.message)
  if (e2) throw new Error(e2.message)
  return { socios: socios ?? [], negocios: negocios ?? [] }
}
