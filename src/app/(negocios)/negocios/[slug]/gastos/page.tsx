import { notFound } from 'next/navigation'
import { GastosNegocio } from '@/modules/negocios/components/GastosNegocio'
import { getNegocioPageContext } from '@/modules/negocios/lib/page-data'
import { isValidNegocioSlug } from '@/modules/negocios/lib/slugs'
import { getSociosTareas } from '@/modules/tareas/lib/actions'

export const dynamic = 'force-dynamic'

export default async function NegocioGastosPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  if (!isValidNegocioSlug(slug)) notFound()

  const ctx = await getNegocioPageContext(slug)
  if (!ctx) notFound()

  const socios =
    ctx.negocio.codigo === 'STGL'
      ? (await getSociosTareas()).map((s) => ({ id: s.id, nombre: s.nombre }))
      : []

  return (
    <GastosNegocio
      negocioId={ctx.negocio.id}
      negocioCodigo={ctx.negocio.codigo}
      socios={socios}
    />
  )
}
