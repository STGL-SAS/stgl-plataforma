import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { InventarioHydrexShell } from '@/modules/inventario-hydrex/components/InventarioHydrexShell'
import { BusinessAlertsBell } from '@/components/ui/BusinessAlertsBell'
import { AlertsBellSkeleton } from '@/components/ui/AlertsBellSkeleton'
import {
  canAccessNegocioCodigo,
  defaultHomeForAccess,
  getSessionAccess,
} from '@/lib/auth/access'

export const dynamic = 'force-dynamic'

export default async function InventarioHydrexLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const access = await getSessionAccess()
  if (!access) redirect('/login')
  if (!canAccessNegocioCodigo(access, 'HYDREX')) {
    redirect(defaultHomeForAccess(access))
  }

  return (
    <InventarioHydrexShell
      headerActions={
        <Suspense fallback={<AlertsBellSkeleton />}>
          <BusinessAlertsBell negocioCodigo="HYDREX" />
        </Suspense>
      }
    >
      {children}
    </InventarioHydrexShell>
  )
}
