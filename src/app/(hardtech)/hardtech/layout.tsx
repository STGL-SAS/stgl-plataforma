import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { HardtechShell } from '@/modules/hardtech/components/HardtechShell'
import { BusinessAlertsBell } from '@/components/ui/BusinessAlertsBell'
import { AlertsBellSkeleton } from '@/components/ui/AlertsBellSkeleton'
import {
  canAccessNegocioCodigo,
  defaultHomeForAccess,
  getSessionAccess,
} from '@/lib/auth/access'

export const dynamic = 'force-dynamic'

export default async function HardtechLayout({ children }: { children: React.ReactNode }) {
  const access = await getSessionAccess()
  if (!access) redirect('/login')
  if (!canAccessNegocioCodigo(access, 'HARDTECH')) {
    redirect(defaultHomeForAccess(access))
  }

  return (
    <HardtechShell
      headerActions={
        <Suspense fallback={<AlertsBellSkeleton />}>
          <BusinessAlertsBell negocioCodigo="HARDTECH" />
        </Suspense>
      }
    >
      {children}
    </HardtechShell>
  )
}
