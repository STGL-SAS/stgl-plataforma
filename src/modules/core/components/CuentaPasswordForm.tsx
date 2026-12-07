'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  changePassword,
  setPasswordAfterRecovery,
} from '@/modules/core/lib/auth-actions'

export function CuentaPasswordForm({
  email,
  recoveryMode,
}: {
  email: string
  recoveryMode: boolean
}) {
  const router = useRouter()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setOk(null)

    if (newPassword !== confirm) {
      setError('La confirmación no coincide.')
      return
    }

    setBusy(true)
    try {
      const result = recoveryMode
        ? await setPasswordAfterRecovery({ newPassword })
        : await changePassword({ currentPassword, newPassword })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirm('')
      if (recoveryMode) {
        router.replace(result.homeHref || '/login?reset=ok')
        router.refresh()
        return
      }
      setOk('Contraseña actualizada.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cambiar la contraseña')
    } finally {
      setBusy(false)
    }
  }

  const inputClass =
    'w-full rounded-lg border border-[var(--cmd-border)] bg-[var(--cmd-panel)] px-3 py-2 text-sm text-[var(--cmd-text)]'

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4">
      <p className="text-sm text-[var(--cmd-text-muted)]">
        Cuenta: <span className="text-[var(--cmd-text)]">{email}</span>
      </p>

      {recoveryMode ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          Elige una nueva contraseña para terminar el restablecimiento.
        </p>
      ) : (
        <label className="block text-sm">
          <span className="mb-1 block text-[var(--cmd-text-muted)]">Contraseña actual</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={inputClass}
          />
        </label>
      )}

      <label className="block text-sm">
        <span className="mb-1 block text-[var(--cmd-text-muted)]">Nueva contraseña</span>
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className={inputClass}
        />
      </label>

      <label className="block text-sm">
        <span className="mb-1 block text-[var(--cmd-text-muted)]">Confirmar nueva contraseña</span>
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={inputClass}
        />
      </label>

      {error && (
        <p className="rounded-lg border border-[var(--cmd-decline)]/40 bg-[var(--cmd-decline)]/10 px-3 py-2 text-sm text-[var(--cmd-decline)]">
          {error}
        </p>
      )}
      {ok && (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
          {ok}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-[var(--cmd-panel-hover)] px-4 py-2.5 text-sm font-medium text-[var(--cmd-text)] hover:opacity-90 disabled:opacity-60"
      >
        {busy ? 'Guardando…' : recoveryMode ? 'Guardar nueva contraseña' : 'Cambiar contraseña'}
      </button>
    </form>
  )
}
