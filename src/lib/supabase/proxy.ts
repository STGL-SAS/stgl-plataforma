import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import {
  defaultHomeForAccess,
  isPublicPath,
  pathAllowedForAccess,
  type SessionAccess,
} from '@/lib/auth/access'
import {
  ACCESS_CACHE_COOKIE,
  accessCacheCookieOptions,
  decodeAccessCache,
  encodeAccessCache,
} from '@/lib/auth/access-cache'
import { MUST_RESET_PASSWORD_COOKIE } from '@/lib/auth/password-reset-cookie'

type RoleRow = {
  rol: 'superadmin' | 'usuario_normal'
  negocios_permitidos: string[] | null
}

async function loadAccessFromCookieSession(
  request: NextRequest
): Promise<{ response: NextResponse; access: SessionAccess | null; userId: string | null }> {
  let response = NextResponse.next({ request })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) {
    return { response, access: null, userId: null }
  }

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  // getSession lee el JWT de la cookie (rápido). getUser pegaría Auth en cada request.
  const {
    data: { session },
  } = await supabase.auth.getSession()
  const user = session?.user
  if (!user) {
    response.cookies.set(ACCESS_CACHE_COOKIE, '', { ...accessCacheCookieOptions(0), maxAge: 0 })
    return { response, access: null, userId: null }
  }

  const cached = await decodeAccessCache(request.cookies.get(ACCESS_CACHE_COOKIE)?.value)
  if (cached && cached.userId === user.id) {
    return { response, access: cached, userId: user.id }
  }

  const { data: ur } = await supabase
    .from('usuarios_roles')
    .select('rol, negocios_permitidos')
    .eq('user_id', user.id)
    .maybeSingle()

  const role = ur as RoleRow | null
  const isSuperadmin = role?.rol === 'superadmin'
  let negocioCodigos: string[] = []
  let negocioIds: string[] = role?.negocios_permitidos ?? []

  if (!isSuperadmin && negocioIds.length > 0) {
    const { data: negocios } = await supabase
      .from('negocios')
      .select('id, codigo')
      .in('id', negocioIds)
    negocioCodigos = (negocios ?? []).map((n) => String(n.codigo).toUpperCase())
    negocioIds = (negocios ?? []).map((n) => n.id as string)
  }

  // Allowlist sync vía RPC ligera no disponible en edge: si no hay fila aún,
  // dejar pasar a /login post-callback o a home; el server sync completa el perfil.
  const access: SessionAccess = {
    userId: user.id,
    email: user.email ?? '',
    isSuperadmin: Boolean(isSuperadmin),
    socioId: null,
    negocioCodigos,
    negocioIds,
    homeHref: '/',
  }
  access.homeHref = defaultHomeForAccess(access)

  // Cache firmado ~5 min: siguientes clics no vuelven a consultar roles/negocios.
  if (access.isSuperadmin || access.negocioCodigos.length > 0) {
    response.cookies.set(ACCESS_CACHE_COOKIE, await encodeAccessCache(access), accessCacheCookieOptions())
  }

  return { response, access, userId: user.id }
}

function isPasswordResetLockPath(pathname: string): boolean {
  return (
    pathname === '/cuenta' ||
    pathname.startsWith('/cuenta/') ||
    pathname.startsWith('/auth/') ||
    pathname === '/login' ||
    pathname.startsWith('/login/')
  )
}

export async function handleAuthProxy(request: NextRequest): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname
  const { response, access } = await loadAccessFromCookieSession(request)
  const mustResetPassword = request.cookies.get(MUST_RESET_PASSWORD_COOKIE)?.value === '1'

  if (isPublicPath(pathname)) {
    // En recovery no mandar al home: tiene que terminar en /cuenta
    if (mustResetPassword && (pathname === '/login' || pathname.startsWith('/login/'))) {
      const url = request.nextUrl.clone()
      url.pathname = '/cuenta'
      url.search = 'modo=recuperacion'
      return NextResponse.redirect(url)
    }
    const canLeaveLogin =
      !mustResetPassword &&
      access &&
      (access.isSuperadmin || access.negocioCodigos.length > 0) &&
      (pathname === '/login' || pathname.startsWith('/login/'))
    if (canLeaveLogin && access) {
      const url = request.nextUrl.clone()
      url.pathname = access.homeHref
      url.search = ''
      return NextResponse.redirect(url)
    }
    return response
  }

  if (!access) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.searchParams.set('next', pathname)
    return NextResponse.redirect(url)
  }

  // Tras clic en “reset password”, la sesión existe pero no debe navegar la app
  if (mustResetPassword && !isPasswordResetLockPath(pathname)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Debes cambiar la contraseña antes de continuar.' },
        { status: 403 }
      )
    }
    const url = request.nextUrl.clone()
    url.pathname = '/cuenta'
    url.search = 'modo=recuperacion'
    return NextResponse.redirect(url)
  }

  // Perfil aún sin roles (primer login): dejar entrar y que el server sincronice
  if (!access.isSuperadmin && access.negocioCodigos.length === 0) {
    if (pathname === '/' || pathname.startsWith('/negocios/') || pathname.startsWith('/cuenta')) {
      return response
    }
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  if (pathname === '/' && !access.isSuperadmin) {
    const url = request.nextUrl.clone()
    url.pathname = access.homeHref
    return NextResponse.redirect(url)
  }

  if (!pathAllowedForAccess(pathname, access)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }
    const url = request.nextUrl.clone()
    url.pathname = access.homeHref
    return NextResponse.redirect(url)
  }

  return response
}
