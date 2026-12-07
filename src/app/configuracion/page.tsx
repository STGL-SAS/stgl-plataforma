import {
  ConfigAccesoUsuarios,
  ConfigHydrexLinks,
  ConfigParticipacion,
} from '@/modules/core/components/ConfiguracionPanels'
import { ConfiguracionShell } from '@/modules/core/components/ConfiguracionShell'
import {
  getAccesoUsuarios,
  getParticipaciones,
  getSociosYNegocios,
} from '@/modules/core/lib/configuracion'
import { getConfigAuth } from '@/modules/core/lib/dashboard'

export const dynamic = 'force-dynamic'

export default async function ConfiguracionPage() {
  const auth = await getConfigAuth()

  let participaciones: Awaited<ReturnType<typeof getParticipaciones>> = []
  let accesos: Awaited<ReturnType<typeof getAccesoUsuarios>> = []
  let socios: { id: string; nombre: string }[] = []
  let negocios: { id: string; codigo: string; nombre: string }[] = []
  let error: string | null = null

  if (!auth.isSuperadmin) {
    return (
      <ConfiguracionShell>
        <p className="cmd-panel rounded-xl px-4 py-3 text-sm text-[var(--cmd-decline)]">
          Solo un superadmin puede ver Configuración.
        </p>
      </ConfiguracionShell>
    )
  }

  try {
    const [p, catalog, a] = await Promise.all([
      getParticipaciones(),
      getSociosYNegocios(),
      getAccesoUsuarios(),
    ])
    participaciones = p
    socios = catalog.socios as { id: string; nombre: string }[]
    negocios = catalog.negocios as { id: string; codigo: string; nombre: string }[]
    accesos = a
  } catch (e) {
    error = e instanceof Error ? e.message : 'Error al cargar configuración'
  }

  return (
    <ConfiguracionShell>
      <div className="space-y-10">
        {error && (
          <p className="cmd-panel rounded-xl px-4 py-3 text-sm text-[var(--cmd-decline)]">{error}</p>
        )}
        <ConfigHydrexLinks />
        <ConfigParticipacion
          initial={participaciones}
          socios={socios}
          negocios={negocios}
          canEdit={auth.isSuperadmin}
        />
        <ConfigAccesoUsuarios
          initial={accesos}
          socios={socios}
          negocios={negocios}
          canEdit={auth.isSuperadmin}
        />
      </div>
    </ConfiguracionShell>
  )
}
