'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'

export type ClienteOption = { id: string; nombre: string }

type Props = {
  clientes: ClienteOption[]
  value: string
  onChange: (clienteId: string) => void
  /** Crea cliente y devuelve el registro; el picker lo selecciona. */
  onCreate: (nombre: string) => Promise<ClienteOption>
  onClientesChange?: (clientes: ClienteOption[]) => void
  allowSinCliente?: boolean
  sinClienteLabel?: string
  label?: string
  disabled?: boolean
  className?: string
  selectClassName?: string
}

export function ClientePicker({
  clientes,
  value,
  onChange,
  onCreate,
  onClientesChange,
  allowSinCliente = true,
  sinClienteLabel = 'NN / Sin cliente',
  label = 'Cliente',
  disabled,
  className,
  selectClassName = 'rounded-md border border-[var(--cmd-border)] bg-[var(--cmd-bg)] px-3 py-2 text-[var(--cmd-text)]',
}: Props) {
  const [creating, setCreating] = useState(false)
  const [nuevoNombre, setNuevoNombre] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function crear(e: React.FormEvent) {
    e.preventDefault()
    const nombre = nuevoNombre.trim()
    if (!nombre) return
    setBusy(true)
    setError(null)
    try {
      const created = await onCreate(nombre)
      const next = [...clientes.filter((c) => c.id !== created.id), created].sort((a, b) =>
        a.nombre.localeCompare(b.nombre, 'es')
      )
      onClientesChange?.(next)
      onChange(created.id)
      setNuevoNombre('')
      setCreating(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el cliente')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={className ?? 'flex flex-col gap-1 text-sm'}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-[var(--cmd-text)]">{label}</span>
        {!creating && (
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => {
              setCreating(true)
              setError(null)
            }}
            className="inline-flex items-center gap-1 text-xs text-[var(--cmd-text-muted)] hover:text-[var(--cmd-text)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo
          </button>
        )}
      </div>

      <select
        className={selectClassName}
        value={value}
        disabled={disabled || busy}
        onChange={(e) => onChange(e.target.value)}
      >
        {allowSinCliente && <option value="">{sinClienteLabel}</option>}
        {!allowSinCliente && <option value="">Seleccionar…</option>}
        {clientes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </select>

      {creating && (
        <form onSubmit={(e) => void crear(e)} className="mt-1 flex flex-wrap gap-2">
          <input
            autoFocus
            className={`min-w-[12rem] flex-1 ${selectClassName}`}
            placeholder="Nombre del cliente"
            value={nuevoNombre}
            disabled={busy}
            onChange={(e) => setNuevoNombre(e.target.value)}
          />
          <button
            type="submit"
            disabled={busy || !nuevoNombre.trim()}
            className="rounded-md bg-[var(--cmd-panel-hover)] px-3 py-2 text-sm text-[var(--cmd-text)] disabled:opacity-50"
          >
            {busy ? 'Creando…' : 'Crear'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setCreating(false)
              setNuevoNombre('')
              setError(null)
            }}
            className="px-2 py-2 text-sm text-[var(--cmd-text-muted)] hover:text-[var(--cmd-text)]"
          >
            Cancelar
          </button>
        </form>
      )}

      {error && <p className="text-xs text-[var(--cmd-decline)]">{error}</p>}
    </div>
  )
}
