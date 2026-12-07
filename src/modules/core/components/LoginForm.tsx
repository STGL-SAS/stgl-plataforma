'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  requestPasswordReset,
  signInWithPassword,
  signUpAuthorized,
} from '@/modules/core/lib/auth-actions'

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'reset') {
        const result = await requestPasswordReset({ email })
        if (!result.ok) {
          setError(result.error)
          return
        }
        setInfo(
          'Te enviamos un enlace. Ábrelo una sola vez (Gmail a veces lo “visita” solo y lo invalida). Si falla, pide otro o cambia la contraseña desde Mi cuenta si ya estás logueado.'
        )
        return
      }

      const result =
        mode === 'login'
          ? await signInWithPassword({ email, password })
          : await signUpAuthorized({ email, password })
      if (!result.ok) {
        setError(result.error)
        return
      }
      const dest =
        nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')
          ? nextPath
          : result.homeHref
      router.replace(dest)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al autenticar')
    } finally {
      setBusy(false)
    }
  }

  const inputClass =
    'w-full rounded-lg border border-[var(--cmd-border)] bg-[var(--cmd-panel)] px-3 py-2 text-sm text-[var(--cmd-text)]'

  return (
    <form onSubmit={onSubmit} className="mx-auto w-full max-w-sm space-y-4">
      <div>
        <label className="mb-1 block text-sm text-[var(--cmd-text-muted)]" htmlFor="email">
          Correo
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </div>

      {mode !== 'reset' && (
        <div>
          <label className="mb-1 block text-sm text-[var(--cmd-text-muted)]" htmlFor="password">
            Contraseña
          </label>
          <input
            id="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-[var(--cmd-decline)]/40 bg-[var(--cmd-decline)]/10 px-3 py-2 text-sm text-[var(--cmd-decline)]">
          {error}
        </p>
      )}
      {info && (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
          {info}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-[var(--cmd-panel-hover)] px-3 py-2.5 text-sm font-medium text-[var(--cmd-text)] hover:opacity-90 disabled:opacity-60"
      >
        {busy
          ? 'Espera…'
          : mode === 'login'
            ? 'Entrar'
            : mode === 'signup'
              ? 'Crear cuenta'
              : 'Enviar enlace'}
      </button>

      <div className="space-y-2 text-center text-xs text-[var(--cmd-text-muted)]">
        {mode === 'login' && (
          <>
            <p>
              ¿Primera vez y ya te autorizaron?{' '}
              <button
                type="button"
                className="underline hover:text-[var(--cmd-text)]"
                onClick={() => {
                  setMode('signup')
                  setError(null)
                  setInfo(null)
                }}
              >
                Crear contraseña
              </button>
            </p>
            <p>
              <button
                type="button"
                className="underline hover:text-[var(--cmd-text)]"
                onClick={() => {
                  setMode('reset')
                  setError(null)
                  setInfo(null)
                }}
              >
                Olvidé mi contraseña
              </button>
            </p>
          </>
        )}
        {mode === 'signup' && (
          <p>
            ¿Ya tienes cuenta?{' '}
            <button
              type="button"
              className="underline hover:text-[var(--cmd-text)]"
              onClick={() => {
                setMode('login')
                setError(null)
                setInfo(null)
              }}
            >
              Iniciar sesión
            </button>
          </p>
        )}
        {mode === 'reset' && (
          <p>
            <button
              type="button"
              className="underline hover:text-[var(--cmd-text)]"
              onClick={() => {
                setMode('login')
                setError(null)
                setInfo(null)
              }}
            >
              Volver a iniciar sesión
            </button>
          </p>
        )}
      </div>
    </form>
  )
}
