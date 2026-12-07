'use client'

import type { SocioOption, TareaHistorialRow } from '../types'
import { ESTADO_LABEL, EVENTO_LABEL, type TareaEstado } from '../types'

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString('es-CO', {
      dateStyle: 'short',
      timeStyle: 'short',
    })
  } catch {
    return iso
  }
}

function labelEstado(value: string | null) {
  if (!value) return '—'
  return ESTADO_LABEL[value as TareaEstado] ?? value
}

function labelResponsable(value: string | null, socios: SocioOption[]) {
  if (!value) return 'Sin asignar'
  return socios.find((s) => s.id === value)?.nombre ?? value
}

interface Props {
  historial: TareaHistorialRow[]
  socios: SocioOption[]
  loading?: boolean
  /** Limita cuántos eventos se renderizan (p. ej. vista previa). */
  limit?: number
  className?: string
}

export function TareaHistorialTimeline({
  historial,
  socios,
  loading,
  limit,
  className,
}: Props) {
  if (loading) {
    return <p className="text-sm text-[var(--cmd-text-muted)]">Cargando historial…</p>
  }

  if (historial.length === 0) {
    return <p className="text-sm text-[var(--cmd-text-muted)]">Aún no hay eventos en el historial.</p>
  }

  const visible = typeof limit === 'number' ? historial.slice(0, limit) : historial

  return (
    <ol className={`space-y-3 border-l border-[var(--cmd-border)] pl-4 ${className ?? ''}`}>
      {visible.map((ev) => {
        let detalle = ''
        if (ev.tipo_evento === 'creacion') {
          detalle = `Estado inicial: ${labelEstado(ev.valor_nuevo)}`
        } else if (ev.tipo_evento === 'cambio_estado') {
          detalle = `${labelEstado(ev.valor_anterior)} → ${labelEstado(ev.valor_nuevo)}`
        } else if (ev.tipo_evento === 'cambio_responsable') {
          detalle = `${labelResponsable(ev.valor_anterior, socios)} → ${labelResponsable(ev.valor_nuevo, socios)}`
        } else if (ev.tipo_evento === 'comentario') {
          detalle = ev.comentario ?? ''
        } else if (ev.tipo_evento === 'documento_adjunto') {
          detalle = ev.documentos?.nombre ?? ev.valor_nuevo ?? 'Documento'
        }

        return (
          <li key={ev.id} className="relative">
            <span className="absolute -left-[1.35rem] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--cmd-text-dim)]" />
            <p className="text-sm font-medium text-[var(--cmd-text)]">{EVENTO_LABEL[ev.tipo_evento]}</p>
            <p className="whitespace-pre-wrap break-words text-sm text-[var(--cmd-text-muted)] [overflow-wrap:anywhere]">
              {detalle}
            </p>
            {ev.tipo_evento === 'documento_adjunto' && ev.documentos?.onedrive_web_url && (
              <a
                href={ev.documentos.onedrive_web_url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-[var(--cmd-hydrex)] hover:underline"
              >
                Abrir en OneDrive
              </a>
            )}
            <p className="mt-0.5 text-xs text-[var(--cmd-text-dim)]">
              {ev.actor_nombre ? `${ev.actor_nombre} · ` : null}
              {formatWhen(ev.created_at)}
            </p>
          </li>
        )
      })}
    </ol>
  )
}
