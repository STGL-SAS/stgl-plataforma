import { notFound } from 'next/navigation'
import { TareasNegocio } from '@/modules/negocios/components/TareasNegocio'
import { getNegocioTareasContext } from '@/modules/negocios/lib/page-data'
import { isValidNegocioSlug } from '@/modules/negocios/lib/slugs'
import { getTareas } from '@/modules/tareas/lib/actions'
import type { TareaRow } from '@/modules/tareas/types'

export const dynamic = 'force-dynamic'

export default async function NegocioTareasPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  if (!isValidNegocioSlug(slug)) notFound()

  const ctx = await getNegocioTareasContext(slug)
  if (!ctx) notFound()

  let initialTareas: TareaRow[] = []
  try {
    initialTareas = await getTareas(ctx.negocio.id)
  } catch {
    initialTareas = []
  }

  return (
    <TareasNegocio
      negocioId={ctx.negocio.id}
      negocios={ctx.negociosTareas}
      socios={ctx.sociosTareas}
      initialTareas={initialTareas}
    />
  )
}
