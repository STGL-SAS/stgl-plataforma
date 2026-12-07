import type { TareaEstado, TareaRow } from '../types'

export type UrgenciaTarea = 'vencida' | 'proxima' | 'pendiente' | 'ok' | 'resuelta'

function todayYmd(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function addDaysYmd(base: string, days: number): string {
  const [y, m, d] = base.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + days)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

export function urgenciaTarea(tarea: Pick<TareaRow, 'estado' | 'fecha_limite'>): UrgenciaTarea {
  if (tarea.estado === 'resuelto') return 'resuelta'

  const hoy = todayYmd()
  const limite = tarea.fecha_limite?.slice(0, 10) || null

  if (limite) {
    if (limite < hoy) return 'vencida'
    if (limite <= addDaysYmd(hoy, 2)) return 'proxima'
  }

  if (tarea.estado === 'pendiente') return 'pendiente'
  return 'ok'
}

export function urgenciaCardClass(urgencia: UrgenciaTarea): string {
  switch (urgencia) {
    case 'vencida':
      return 'border-red-500/55 bg-red-950/35 hover:border-red-400/70'
    case 'proxima':
      return 'border-orange-500/50 bg-orange-950/30 hover:border-orange-400/65'
    case 'pendiente':
      return 'border-amber-500/40 bg-amber-950/20 hover:border-amber-400/55'
    case 'resuelta':
      return 'border-emerald-700/35 bg-emerald-950/15 opacity-80 hover:border-emerald-600/50'
    default:
      return 'border-[var(--cmd-border)] bg-[var(--cmd-bg)] hover:border-[var(--cmd-text-dim)]'
  }
}

export function urgenciaFechaClass(urgencia: UrgenciaTarea): string {
  switch (urgencia) {
    case 'vencida':
      return 'text-red-400'
    case 'proxima':
      return 'text-orange-400'
    case 'pendiente':
      return 'text-amber-400/90'
    case 'resuelta':
      return 'text-emerald-500/80'
    default:
      return 'text-[var(--cmd-text-dim)]'
  }
}

export function urgenciaLabel(urgencia: UrgenciaTarea, estado: TareaEstado): string | null {
  if (urgencia === 'vencida') return 'Vencida'
  if (urgencia === 'proxima') return 'Vence pronto'
  if (urgencia === 'pendiente' && estado === 'pendiente') return null
  return null
}
