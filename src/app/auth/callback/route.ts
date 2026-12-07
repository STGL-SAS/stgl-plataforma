import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { EmailOtpType } from '@supabase/supabase-js'
import { syncUsuarioRolFromAllowlist } from '@/lib/auth/access'
import { messageFromAuthError } from '@/lib/auth/auth-errors'
import {
  MUST_RESET_PASSWORD_COOKIE,
  mustResetCookieOptions,
} from '@/lib/auth/password-reset-cookie'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const token_hash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const flow = searchParams.get('flow')
  const nextRaw = searchParams.get('next') ?? '/'

  const fail = (message: string) =>
    NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`)

  if (searchParams.get('error') || searchParams.get('error_code')) {
    return fail(
      messageFromAuthError({
        error: searchParams.get('error'),
        error_code: searchParams.get('error_code'),
        error_description: searchParams.get('error_description'),
      })
    )
  }

  if (!code && !(token_hash && type)) {
    return fail(
      messageFromAuthError({
        error_code: 'otp_expired',
        error_description: 'Email link is invalid or has expired',
      })
    )
  }

  const cookieStore = await cookies()
  const cookiesToApply: { name: string; value: string; options?: Record<string, unknown> }[] =
    []

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
            cookiesToApply.push({ name, value, options })
          })
        },
      },
    }
  )

  let user: { id: string; email?: string | null } | null = null

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (error || !data.user) {
      return fail(
        messageFromAuthError({
          error: error?.message,
          error_code: error?.code,
          error_description: error?.message,
        })
      )
    }
    user = data.user
  } else if (token_hash && type) {
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash })
    if (error || !data.user) {
      return fail(
        messageFromAuthError({
          error: error?.message,
          error_code: error?.code,
          error_description: error?.message,
        })
      )
    }
    user = data.user
  }

  if (!user) {
    return fail('No se pudo validar el enlace.')
  }

  try {
    const access = await syncUsuarioRolFromAllowlist(user)
    if (!access) {
      await supabase.auth.signOut()
      return fail('Correo no autorizado')
    }

    const isRecovery = flow === 'recovery' || type === 'recovery'
    const dest = isRecovery
      ? '/cuenta?modo=recuperacion'
      : nextRaw.startsWith('/') && !nextRaw.startsWith('//') && nextRaw !== '/'
        ? nextRaw
        : access.homeHref

    const response = NextResponse.redirect(new URL(dest, origin))
    cookiesToApply.forEach(({ name, value, options }) => {
      response.cookies.set(name, value, options)
    })
    if (isRecovery) {
      // Sesión temporal de recovery: no puede navegar hasta cambiar la clave
      response.cookies.set(MUST_RESET_PASSWORD_COOKIE, '1', mustResetCookieOptions)
    }
    return response
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Error de perfil')
  }
}
