export const MUST_RESET_PASSWORD_COOKIE = 'stgl_must_reset_password'

export const mustResetCookieOptions = {
  httpOnly: true,
  path: '/',
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 60 * 60, // 1h
}
