import {
  getNegociosTareas,
  getSociosTareas,
  getTareas,
} from '@/modules/tareas/lib/actions'
import { TareasPageClient } from '@/modules/tareas/components/TareasPageClient'
import type { NegocioOption, SocioOption, TareaRow } from '@/modules/tareas/types'

export const dynamic = 'force-dynamic'

export default async function TareasPage() {
  let negocios: NegocioOption[] = []
  let socios: SocioOption[] = []
  let initialTareas: TareaRow[] = []

  try {
    const [neg, soc, tareas] = await Promise.all([
      getNegociosTareas(),
      getSociosTareas(),
      getTareas(null),
    ])
    negocios = neg as NegocioOption[]
    socios = soc as SocioOption[]
    initialTareas = tareas
  } catch {
    // Migración aún no aplicada
  }

  return (
    <TareasPageClient negocios={negocios} socios={socios} initialTareas={initialTareas} />
  )
}
