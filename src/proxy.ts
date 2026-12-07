import type { NextRequest } from 'next/server'
import { handleAuthProxy } from '@/lib/supabase/proxy'

export async function proxy(request: NextRequest) {
  return handleAuthProxy(request)
}

export const config = {
  matcher: [
    /*
     * Excluye estáticos de Next y archivos con extensión común.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
