/** Mensajes legibles para errores de Auth (query o hash). */
export function messageFromAuthError(input: {
  error?: string | null
  error_code?: string | null
  error_description?: string | null
}): string {
  const code = (input.error_code ?? '').toLowerCase()
  const desc = (input.error_description ?? '').replace(/\+/g, ' ')
  const err = (input.error ?? '').toLowerCase()

  if (code === 'otp_expired' || /expired|invalid/i.test(desc) || /otp_expired/.test(err)) {
    return 'El enlace expiró o ya se usó. A veces Gmail lo abre solo y lo invalida. Pide otro con “Olvidé mi contraseña” y ábrelo una sola vez.'
  }
  if (code === 'access_denied' || err === 'access_denied') {
    return desc || 'Acceso denegado. Solicita un enlace nuevo.'
  }
  if (desc) return desc
  if (input.error && input.error !== 'Código inválido') return input.error
  return 'No se pudo validar el enlace. Solicita uno nuevo desde el login.'
}
