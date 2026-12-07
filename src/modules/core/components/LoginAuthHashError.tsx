'use client'

import { useEffect, useState } from 'react'
import { messageFromAuthError } from '@/lib/auth/auth-errors'

/** Lee #error=... del redirect de Supabase (el servidor no ve el hash). */
export function LoginAuthHashError() {
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const hash = window.location.hash.replace(/^#/, '')
    if (!hash) return

    const params = new URLSearchParams(hash)
    if (!params.get('error') && !params.get('error_code')) return

    setMessage(
      messageFromAuthError({
        error: params.get('error'),
        error_code: params.get('error_code'),
        error_description: params.get('error_description'),
      })
    )

    const url = new URL(window.location.href)
    url.hash = ''
    window.history.replaceState({}, '', url.pathname + url.search)
  }, [])

  if (!message) return null

  return (
    <p className="mb-4 max-w-sm rounded-lg border border-[var(--cmd-decline)]/40 bg-[var(--cmd-decline)]/10 px-3 py-2 text-sm text-[var(--cmd-decline)]">
      {message}
    </p>
  )
}
