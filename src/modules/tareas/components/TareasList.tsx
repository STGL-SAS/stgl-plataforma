'use client'

import Link from 'next/link'
import type { TareaRow } from '../types'
import { ESTADO_LABEL, TIPO_LABEL } from '../types'
import { urgenciaFechaClass, urgenciaLabel, urgenciaTarea } from '../lib/urgencia'

interface Props {
  tareas: TareaRow[]
}

export function TareasList({ tareas }: Props) {
  return (
    <div className="cmd-panel overflow-x-auto">
      <table className="cmd-table min-w-full text-sm">
        <thead className="text-left">
          <tr>
            <th className="px-4 py-3">Título</th>
            <th className="px-4 py-3">Negocio</th>
            <th className="px-4 py-3">Tipo</th>
            <th className="px-4 py-3">Estado</th>
            <th className="px-4 py-3">Responsable</th>
            <th className="px-4 py-3">Fecha límite</th>
          </tr>
        </thead>
        <tbody>
          {tareas.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-[var(--cmd-text-dim)]">
                No hay tareas para este filtro.
              </td>
            </tr>
          )}
          {tareas.map((t) => {
            const urgencia = urgenciaTarea(t)
            const badge = urgenciaLabel(urgencia, t.estado)
            return (
              <tr key={t.id} className="hover:bg-[var(--cmd-panel-hover)]">
                <td className="px-4 py-3">
                  <Link
                    href={`/tareas/${t.id}`}
                    className="font-medium text-[var(--cmd-text)] hover:underline"
                  >
                    {t.titulo}
                  </Link>
                  {badge && (
                    <span
                      className={`ml-2 text-[10px] font-semibold uppercase ${
                        urgencia === 'vencida' ? 'text-red-400' : 'text-orange-400'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-[var(--cmd-text-muted)]">
                  {t.negocios?.codigo ?? t.negocios?.nombre ?? '—'}
                </td>
                <td className="px-4 py-3 text-[var(--cmd-text-muted)]">{TIPO_LABEL[t.tipo]}</td>
                <td className="px-4 py-3 text-[var(--cmd-text-muted)]">{ESTADO_LABEL[t.estado]}</td>
                <td className="px-4 py-3 text-[var(--cmd-text-muted)]">{t.socios?.nombre ?? '—'}</td>
                <td className={`px-4 py-3 ${urgenciaFechaClass(urgencia)}`}>
                  {t.fecha_limite ?? '—'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
