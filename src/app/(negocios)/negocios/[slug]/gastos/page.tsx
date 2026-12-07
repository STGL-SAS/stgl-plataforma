import { notFound } from 'next/navigation'
import { GastosNegocio } from '@/modules/negocios/components/GastosNegocio'
import { getNegocioBySlug } from '@/modules/negocios/lib/queries'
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

  const negocio = await getNegocioBySlug(slug)
  if (!negocio) notFound()

  const socios =
    negocio.codigo === 'STGL'
      ? (await getSociosTareas()).map((s) => ({ id: s.id, nombre: s.nombre }))
      : []

  return (
    <GastosNegocio
      negocioId={negocio.id}
      negocioCodigo={negocio.codigo}
      socios={socios}
    />
  )
}
