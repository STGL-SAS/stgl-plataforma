import { Building2 } from 'lucide-react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionAccess } from '@/lib/auth/access'
import { MUST_RESET_PASSWORD_COOKIE } from '@/lib/auth/password-reset-cookie'
import { CuentaPasswordForm } from '@/modules/core/components/CuentaPasswordForm'
import { ModuleShell } from '@/components/layout/ModuleShell'

export const dynamic = 'force-dynamic'

export default async function CuentaPage({
  searchParams,
}: {
  searchParams: Promise<{ modo?: string }>
}) {
  const access = await getSessionAccess()
  if (!access) redirect('/login?next=/cuenta')

  const params = await searchParams
  const jar = await cookies()
  const recoveryMode =
    params.modo === 'recuperacion' || jar.get(MUST_RESET_PASSWORD_COOKIE)?.value === '1'

  if (recoveryMode) {
    return (
      <div className="flex min-h-full flex-1 flex-col items-center justify-center px-4 py-16">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--cmd-border)] bg-[var(--cmd-panel)]">
            <Building2 className="h-6 w-6 text-[var(--cmd-text)]" aria-hidden />
          </span>
          <div>
            <h1 className="text-xl font-semibold text-[var(--cmd-text)]">Nueva contraseña</h1>
            <p className="mt-1 text-sm text-[var(--cmd-text-muted)]">
              Define tu contraseña para poder iniciar sesión
            </p>
          </div>
        </div>
        <CuentaPasswordForm email={access.email} recoveryMode />
      </div>
    )
  }

  return (
    <ModuleShell title="Mi cuenta" subtitle="Cambia tu contraseña de acceso a la plataforma">
      <div className="cmd-panel p-5">
        <CuentaPasswordForm email={access.email} recoveryMode={false} />
      </div>
    </ModuleShell>
  )
}
