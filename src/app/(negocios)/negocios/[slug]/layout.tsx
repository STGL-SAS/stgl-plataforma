import { Suspense } from 'react'
import { notFound, redirect } from 'next/navigation'
import { NegocioShell } from '@/modules/negocios/components/NegocioShell'
import { getNegocioBySlug } from '@/modules/negocios/lib/queries'
import { isValidNegocioSlug } from '@/modules/negocios/lib/slugs'
import { BusinessAlertsBell } from '@/components/ui/BusinessAlertsBell'
import { AlertsBellSkeleton } from '@/components/ui/AlertsBellSkeleton'
import {
  canAccessNegocioCodigo,
  defaultHomeForAccess,
  getSessionAccess,
} from '@/lib/auth/access'

export const dynamic = 'force-dynamic'

export default async function NegocioLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  if (!isValidNegocioSlug(slug)) notFound()

  const access = await getSessionAccess()
  if (!access) redirect('/login')

  const negocio = await getNegocioBySlug(slug)
  if (!negocio) notFound()

  if (!canAccessNegocioCodigo(access, negocio.codigo)) {
    redirect(defaultHomeForAccess(access))
  }

  return (
    <NegocioShell
      negocio={negocio}
      slug={slug}
      headerActions={
        <Suspense fallback={<AlertsBellSkeleton />}>
          <BusinessAlertsBell negocioCodigo={negocio.codigo} />
        </Suspense>
      }
    >
      {children}
    </NegocioShell>
  )
}
