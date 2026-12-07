import { ResumenNegocio } from '@/modules/negocios/components/ResumenNegocio'
import { getNegocioBySlug } from '@/modules/negocios/lib/queries'
import { getResumenNegocioData } from '@/modules/negocios/lib/resumen-data'
import { isValidNegocioSlug } from '@/modules/negocios/lib/slugs'
import { notFound } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function NegocioResumenPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  if (!isValidNegocioSlug(slug)) notFound()

  const negocio = await getNegocioBySlug(slug)
  if (!negocio) notFound()

  const resumen = await getResumenNegocioData(negocio.id)

  return (
    <ResumenNegocio
      negocioId={negocio.id}
      baseHref={`/negocios/${slug}`}
      data={resumen}
    />
  )
}
