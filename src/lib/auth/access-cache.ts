import type { SessionAccess } from './access'

export const ACCESS_CACHE_COOKIE = 'stgl_access_v1'
const TTL_SECONDS = 5 * 60

type AccessCachePayload = {
  userId: string
  email: string
  isSuperadmin: boolean
  negocioCodigos: string[]
  negocioIds: string[]
  homeHref: string
  exp: number
}

function getSecret(): string {
  return (
    process.env.ACCESS_CACHE_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'stgl-dev-access-cache'
  )
}

function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let binary = ''
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]!)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4))
  const binary = atob(padded + pad)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

async function hmacSign(message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
  return toBase64Url(sig)
}

async function hmacVerify(message: string, signature: string): Promise<boolean> {
  const expected = await hmacSign(message)
  if (expected.length !== signature.length) return false
  let ok = 0
  for (let i = 0; i < expected.length; i++) {
    ok |= expected.charCodeAt(i) ^ signature.charCodeAt(i)
  }
  return ok === 0
}

export function accessToCachePayload(access: SessionAccess): AccessCachePayload {
  return {
    userId: access.userId,
    email: access.email,
    isSuperadmin: access.isSuperadmin,
    negocioCodigos: access.negocioCodigos,
    negocioIds: access.negocioIds,
    homeHref: access.homeHref,
    exp: Math.floor(Date.now() / 1000) + TTL_SECONDS,
  }
}

export function cachePayloadToAccess(payload: AccessCachePayload): SessionAccess {
  return {
    userId: payload.userId,
    email: payload.email,
    isSuperadmin: payload.isSuperadmin,
    socioId: null,
    negocioCodigos: payload.negocioCodigos,
    negocioIds: payload.negocioIds,
    homeHref: payload.homeHref,
  }
}

export async function encodeAccessCache(access: SessionAccess): Promise<string> {
  const payload = accessToCachePayload(access)
  const body = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)))
  const sig = await hmacSign(body)
  return `${body}.${sig}`
}

export async function decodeAccessCache(raw: string | undefined | null): Promise<SessionAccess | null> {
  if (!raw) return null
  const [body, sig] = raw.split('.')
  if (!body || !sig) return null
  if (!(await hmacVerify(body, sig))) return null
  try {
    const json = new TextDecoder().decode(fromBase64Url(body))
    const payload = JSON.parse(json) as AccessCachePayload
    if (!payload.userId || !payload.exp) return null
    if (payload.exp < Math.floor(Date.now() / 1000)) return null
    return cachePayloadToAccess(payload)
  } catch {
    return null
  }
}

export function accessCacheCookieOptions(maxAge = TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  }
}
