'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { defaultHomeForAccess, syncUsuarioRolFromAllowlist } from '@/lib/auth/access'
import {
  ACCESS_CACHE_COOKIE,
  accessCacheCookieOptions,
} from '@/lib/auth/access-cache'
import { MUST_RESET_PASSWORD_COOKIE } from '@/lib/auth/password-reset-cookie'

async function clearMustResetPasswordCookie() {
  const jar = await cookies()
  jar.set(MUST_RESET_PASSWORD_COOKIE, '', { path: '/', maxAge: 0 })
}

async function clearAccessCacheCookie() {
  const jar = await cookies()
  jar.set(ACCESS_CACHE_COOKIE, '', { ...accessCacheCookieOptions(0), maxAge: 0 })
}

export type AuthActionResult = { ok: true; homeHref: string } | { ok: false; error: string }

async function assertAllowlisted(email: string): Promise<{
  ok: true
} | { ok: false; error: string }> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('correos_autorizados')
    .select('email')
    .eq('email', email.trim().toLowerCase())
    .maybeSingle()
  if (error) return { ok: false, error: error.message }
  if (!data) {
    return {
      ok: false,
      error: 'Este correo no está autorizado para entrar a la plataforma.',
    }
  }
  return { ok: true }
}

export async function finalizeLoginSession(): Promise<AuthActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !user) {
    return { ok: false, error: 'No hay sesión activa.' }
  }

  const email = (user.email ?? '').trim().toLowerCase()
  const allowed = await assertAllowlisted(email)
  if (!allowed.ok) {
    await supabase.auth.signOut()
    return allowed
  }

  try {
    const access = await syncUsuarioRolFromAllowlist(user)
    if (!access) {
      await supabase.auth.signOut()
      return { ok: false, error: 'Correo no autorizado.' }
    }
    return { ok: true, homeHref: access.homeHref }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Error al sincronizar perfil' }
  }
}

async function ensureEmailConfirmed(userId: string): Promise<void> {
  const admin = createAdminClient()
  const { error } = await admin.auth.admin.updateUserById(userId, {
    email_confirm: true,
  })
  if (error) throw new Error(error.message)
}

async function findAuthUserIdByEmail(email: string): Promise<string | null> {
  const admin = createAdminClient()
  const listed = await admin.auth.admin.listUsers({ perPage: 200 })
  if (listed.error) throw new Error(listed.error.message)
  const found = listed.data.users.find((u) => u.email?.toLowerCase() === email)
  return found?.id ?? null
}

export async function signInWithPassword(input: {
  email: string
  password: string
}): Promise<AuthActionResult> {
  const email = input.email.trim().toLowerCase()
  const allowed = await assertAllowlisted(email)
  if (!allowed.ok) return allowed

  const supabase = await createClient()
  let { error } = await supabase.auth.signInWithPassword({
    email,
    password: input.password,
  })

  // Allowlist: si el correo aún no está confirmado, lo confirmamos y reintentamos
  if (error && /confirm|not confirmed|email not confirmed/i.test(error.message)) {
    try {
      const userId = await findAuthUserIdByEmail(email)
      if (userId) {
        await ensureEmailConfirmed(userId)
        ;({ error } = await supabase.auth.signInWithPassword({
          email,
          password: input.password,
        }))
      }
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : (error?.message ?? 'Error al iniciar sesión'),
      }
    }
  }

  if (error) {
    return { ok: false, error: error.message }
  }
  return finalizeLoginSession()
}

export async function signUpAuthorized(input: {
  email: string
  password: string
}): Promise<AuthActionResult> {
  const email = input.email.trim().toLowerCase()
  const allowed = await assertAllowlisted(email)
  if (!allowed.ok) return allowed

  if (input.password.length < 8) {
    return { ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
  })

  // Cuenta ya existía → entrar con la contraseña
  if (error) {
    const msg = error.message.toLowerCase()
    if (msg.includes('already') || msg.includes('registered')) {
      return signInWithPassword(input)
    }
    return { ok: false, error: error.message }
  }

  // Identities vacías = Supabase ocultó que el email ya estaba registrado
  if (data.user && (data.user.identities?.length ?? 0) === 0) {
    return signInWithPassword(input)
  }

  // "Confirm email" activo: no hay sesión hasta confirmar.
  // En allowlist confirmamos por admin y abrimos sesión.
  if (!data.session) {
    try {
      const userId = data.user?.id ?? (await findAuthUserIdByEmail(email))
      if (!userId) {
        return {
          ok: false,
          error:
            'Cuenta creada pero sin sesión. Desactiva "Confirm email" en Supabase Auth o inicia sesión tras confirmar el correo.',
        }
      }
      await ensureEmailConfirmed(userId)
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : 'No se pudo confirmar el correo',
      }
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    })
    if (signInError) {
      return { ok: false, error: signInError.message }
    }
  }

  return finalizeLoginSession()
}

export async function signOut(): Promise<void> {
  await clearMustResetPasswordCookie()
  await clearAccessCacheCookie()
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

export async function changePassword(input: {
  currentPassword: string
  newPassword: string
}): Promise<AuthActionResult> {
  if (input.newPassword.length < 8) {
    return { ok: false, error: 'La nueva contraseña debe tener al menos 8 caracteres.' }
  }
  if (input.newPassword === input.currentPassword) {
    return { ok: false, error: 'La nueva contraseña debe ser distinta a la actual.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user?.email) {
    return { ok: false, error: 'Debes iniciar sesión.' }
  }

  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: input.currentPassword,
  })
  if (reauthError) {
    return { ok: false, error: 'La contraseña actual no es correcta.' }
  }

  const { error } = await supabase.auth.updateUser({ password: input.newPassword })
  if (error) {
    return { ok: false, error: error.message }
  }

  await clearMustResetPasswordCookie()
  const access = await syncUsuarioRolFromAllowlist(user)
  return { ok: true, homeHref: access?.homeHref ?? '/' }
}

export async function setPasswordAfterRecovery(input: {
  newPassword: string
}): Promise<AuthActionResult> {
  if (input.newPassword.length < 8) {
    return { ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    return { ok: false, error: 'Enlace inválido o expirado. Solicita otro restablecimiento.' }
  }

  const { error } = await supabase.auth.updateUser({ password: input.newPassword })
  if (error) {
    return { ok: false, error: error.message }
  }

  await clearMustResetPasswordCookie()
  await supabase.auth.signOut()
  // Volver al login: el reset no deja la sesión abierta
  return { ok: true, homeHref: '/login?reset=ok' }
}

export async function requestPasswordReset(input: {
  email: string
}): Promise<AuthActionResult> {
  const email = input.email.trim().toLowerCase()
  const allowed = await assertAllowlisted(email)
  if (!allowed.ok) return allowed

  const supabase = await createClient()
  const h = await headers()
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000'
  const proto = h.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https')
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || `${proto}://${host}`

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    // flow=recovery evita query anidadas que rompen el redirect de Supabase
    redirectTo: `${origin}/auth/callback?flow=recovery`,
  })
  if (error) {
    return { ok: false, error: error.message }
  }

  return { ok: true, homeHref: '/login' }
}

export async function getPostLoginHome(): Promise<string> {
  const result = await finalizeLoginSession()
  if (!result.ok) return '/login'
  return result.homeHref || defaultHomeForAccess({
    userId: '',
    email: '',
    isSuperadmin: true,
    socioId: null,
    negocioCodigos: [],
    negocioIds: [],
    homeHref: '/',
  })
}
