import { Building2 } from 'lucide-react'
import { LoginForm } from '@/modules/core/components/LoginForm'
import { LoginAuthHashError } from '@/modules/core/components/LoginAuthHashError'
import { messageFromAuthError } from '@/lib/auth/auth-errors'

export const dynamic = 'force-dynamic'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string
    error?: string
    error_code?: string
    error_description?: string
    reset?: string
  }>
}) {
  const params = await searchParams
  const queryError =
    params.error || params.error_code || params.error_description
      ? messageFromAuthError({
          error: params.error,
          error_code: params.error_code,
          error_description: params.error_description,
        })
      : null

  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center px-4 py-16">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--cmd-border)] bg-[var(--cmd-panel)]">
          <Building2 className="h-6 w-6 text-[var(--cmd-text)]" aria-hidden />
        </span>
        <div>
          <h1 className="text-xl font-semibold text-[var(--cmd-text)]">STGL Plataforma</h1>
          <p className="mt-1 text-sm text-[var(--cmd-text-muted)]">
            Acceso solo para correos autorizados
          </p>
        </div>
      </div>

      {params.reset === 'ok' && (
        <p className="mb-4 max-w-sm rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
          Contraseña actualizada. Ya puedes iniciar sesión.
        </p>
      )}
      {queryError && (
        <p className="mb-4 max-w-sm rounded-lg border border-[var(--cmd-decline)]/40 bg-[var(--cmd-decline)]/10 px-3 py-2 text-sm text-[var(--cmd-decline)]">
          {queryError}
        </p>
      )}
      <LoginAuthHashError />

      <LoginForm nextPath={params.next} />
    </div>
  )
}
