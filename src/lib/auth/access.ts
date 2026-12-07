import { cache } from 'react'
import { cookies } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { codigoToSlug, negocioHref } from '@/modules/negocios/lib/slugs'
import {
  ACCESS_CACHE_COOKIE,
  accessCacheCookieOptions,
  decodeAccessCache,
  encodeAccessCache,
} from '@/lib/auth/access-cache'

export type SessionAccess = {
  userId: string
  email: string
  isSuperadmin: boolean
  socioId: string | null
  /** Códigos de negocio permitidos; vacío + superadmin = todos */
  negocioCodigos: string[]
  negocioIds: string[]
  homeHref: string
}

const PUBLIC_PREFIXES = [
  '/login',
  '/auth/callback',
  '/api/webhooks/',
  '/api/cron/',
  '/icon',
  '/apple-icon',
]

export function isPublicPath(pathname: string): boolean {
  if (pathname === '/login' || pathname.startsWith('/login/')) return true
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p))
}

export function pathAllowedForAccess(pathname: string, access: SessionAccess): boolean {
  if (access.isSuperadmin) return true

  const allowed = new Set(access.negocioCodigos.map((c) => c.toUpperCase()))
  if (allowed.size === 0) return false

  // Home: se redirige en proxy; permitir para no loop
  if (pathname === '/') return true

  // Cuenta propia (cambio de contraseña) — todos los usuarios autenticados
  if (pathname === '/cuenta' || pathname.startsWith('/cuenta/')) return true

  // Detalle/listado de tareas: el enforcement fino es por negocio_id en server actions
  if (pathname === '/tareas' || pathname.startsWith('/tareas/')) return true

  if (
    (pathname === '/hardtech' || pathname.startsWith('/hardtech/')) &&
    allowed.has('HARDTECH')
  ) {
    return true
  }

  if (
    (pathname === '/inventario-hydrex' || pathname.startsWith('/inventario-hydrex/')) &&
    allowed.has('HYDREX')
  ) {
    return true
  }

  const negocioMatch = pathname.match(/^\/negocios\/([^/]+)/)
  if (negocioMatch) {
    const slug = negocioMatch[1]
    for (const codigo of allowed) {
      if (codigoToSlug(codigo) === slug) return true
    }
    return false
  }

  // APIs de lectura de documentos del explorer embebido (scope real en la ruta)
  if (pathname === '/api/documentos' || pathname.startsWith('/api/documentos/')) {
    return true
  }

  if (pathname.startsWith('/api/')) {
    return false
  }

  // Rutas globales de plataforma: no para usuarios limitados
  return false
}

export function defaultHomeForAccess(access: SessionAccess): string {
  if (access.isSuperadmin) return '/'
  const first = access.negocioCodigos[0]
  return first ? negocioHref(first) : '/login'
}

async function resolveNegocioIds(codigos: string[]): Promise<{ ids: string[]; codigos: string[] }> {
  if (codigos.length === 0) return { ids: [], codigos: [] }
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('negocios')
    .select('id, codigo')
    .in('codigo', codigos.map((c) => c.toUpperCase()))
  if (error) throw new Error(error.message)
  const rows = data ?? []
  return {
    ids: rows.map((r) => r.id as string),
    codigos: rows.map((r) => (r.codigo as string).toUpperCase()),
  }
}

/**
 * Si el correo está en la allowlist, materializa/actualiza usuarios_roles
 * (y enlaza socio.user_id cuando aplica).
 */
export async function syncUsuarioRolFromAllowlist(user: {
  id: string
  email?: string | null
}): Promise<SessionAccess | null> {
  const email = (user.email ?? '').trim().toLowerCase()
  if (!email) return null

  const admin = createAdminClient()
  const { data: allow, error } = await admin
    .from('correos_autorizados')
    .select('email, rol, socio_id, negocios_codigos')
    .eq('email', email)
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!allow) return null

  const rawCodigos = (allow.negocios_codigos as string[] | null) ?? []
  const resolved = await resolveNegocioIds(rawCodigos)
  const isSuperadmin = allow.rol === 'superadmin'

  const { error: upsertError } = await admin.from('usuarios_roles').upsert(
    {
      user_id: user.id,
      rol: allow.rol,
      socio_id: allow.socio_id,
      negocios_permitidos: isSuperadmin ? null : resolved.ids,
    },
    { onConflict: 'user_id' }
  )
  if (upsertError) throw new Error(upsertError.message)

  if (allow.socio_id) {
    await admin.from('socios').update({ user_id: user.id }).eq('id', allow.socio_id)
  }

  const access: SessionAccess = {
    userId: user.id,
    email,
    isSuperadmin,
    socioId: (allow.socio_id as string | null) ?? null,
    negocioCodigos: isSuperadmin ? [] : resolved.codigos,
    negocioIds: isSuperadmin ? [] : resolved.ids,
    homeHref: '/',
  }
  access.homeHref = defaultHomeForAccess(access)
  return access
}

async function persistAccessCache(access: SessionAccess) {
  try {
    const jar = await cookies()
    jar.set(ACCESS_CACHE_COOKIE, await encodeAccessCache(access), accessCacheCookieOptions())
  } catch {
    // Puede fallar fuera de un request mutable; el proxy también escribe la cookie.
  }
}

/** Una sola resolución de sesión por request React (layout + actions). */
export const getSessionAccess = cache(async (): Promise<SessionAccess | null> => {
  const supabase = await createClient()
  // JWT local: evita roundtrip a Auth en cada navegación. Roles van en cookie firmada.
  const {
    data: { session },
  } = await supabase.auth.getSession()
  const user = session?.user
  if (!user) return null

  const jar = await cookies()
  const cached = await decodeAccessCache(jar.get(ACCESS_CACHE_COOKIE)?.value)
  if (cached && cached.userId === user.id) {
    return {
      ...cached,
      email: user.email ?? cached.email,
    }
  }

  const admin = createAdminClient()
  const { data: ur } = await admin
    .from('usuarios_roles')
    .select('rol, socio_id, negocios_permitidos')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!ur) {
    const synced = await syncUsuarioRolFromAllowlist(user)
    if (synced) await persistAccessCache(synced)
    return synced
  }

  const isSuperadmin = ur.rol === 'superadmin'
  let negocioIds = (ur.negocios_permitidos as string[] | null) ?? []
  let negocioCodigos: string[] = []

  if (!isSuperadmin && negocioIds.length > 0) {
    const { data: negocios } = await admin
      .from('negocios')
      .select('id, codigo')
      .in('id', negocioIds)
    negocioCodigos = (negocios ?? []).map((n) => (n.codigo as string).toUpperCase())
    negocioIds = (negocios ?? []).map((n) => n.id as string)
  }

  // Perfil incompleto / allowlist más reciente: re-sincronizar
  if (!isSuperadmin && negocioCodigos.length === 0) {
    const synced = await syncUsuarioRolFromAllowlist(user)
    if (synced) await persistAccessCache(synced)
    return synced
  }

  const access: SessionAccess = {
    userId: user.id,
    email: user.email ?? '',
    isSuperadmin,
    socioId: (ur.socio_id as string | null) ?? null,
    negocioCodigos,
    negocioIds,
    homeHref: '/',
  }
  access.homeHref = defaultHomeForAccess(access)
  await persistAccessCache(access)
  return access
})

export async function requireSessionAccess(): Promise<SessionAccess> {
  const access = await getSessionAccess()
  if (!access) {
    throw new Error('Debes iniciar sesión.')
  }
  return access
}

export async function assertSuperadmin(): Promise<SessionAccess> {
  const access = await requireSessionAccess()
  if (!access.isSuperadmin) {
    throw new Error('Solo un superadmin puede realizar esta acción.')
  }
  return access
}

export function canAccessNegocioCodigo(access: SessionAccess, codigo: string): boolean {
  if (access.isSuperadmin) return true
  return access.negocioCodigos.includes(codigo.toUpperCase())
}

export function canAccessNegocioId(access: SessionAccess, negocioId: string): boolean {
  if (access.isSuperadmin) return true
  return Boolean(negocioId) && access.negocioIds.includes(negocioId)
}

/** Superadmin = todos; limitado = solo sus ids (error si no tiene ninguno). */
export function allowedNegocioIdsOrThrow(access: SessionAccess): string[] | 'all' {
  if (access.isSuperadmin) return 'all'
  if (access.negocioIds.length === 0) {
    throw new Error('No tienes negocios asignados.')
  }
  return access.negocioIds
}

export async function assertNegocioAccess(negocioId: string): Promise<SessionAccess> {
  const access = await requireSessionAccess()
  if (!canAccessNegocioId(access, negocioId)) {
    throw new Error('No tienes acceso a este negocio.')
  }
  return access
}

export async function assertNegocioCodigoAccess(codigo: string): Promise<SessionAccess> {
  const access = await requireSessionAccess()
  if (!canAccessNegocioCodigo(access, codigo)) {
    throw new Error('No tienes acceso a este negocio.')
  }
  return access
}

/** Resuelve negocio_id de una tarea y valida acceso. */
export async function assertTareaNegocioAccess(tareaId: string): Promise<{
  access: SessionAccess
  negocioId: string
}> {
  const access = await requireSessionAccess()
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('tareas')
    .select('negocio_id')
    .eq('id', tareaId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data?.negocio_id) throw new Error('Tarea no encontrada.')
  if (!canAccessNegocioId(access, data.negocio_id as string)) {
    throw new Error('No tienes acceso a esta tarea.')
  }
  return { access, negocioId: data.negocio_id as string }
}
