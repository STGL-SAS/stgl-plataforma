'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getTareaHistorial } from '../lib/actions'
import type { TareaHistorialRow } from '../types'

export function useTareaHistorial(tareaId: string, initialHistorial?: TareaHistorialRow[]) {
  const [historial, setHistorial] = useState<TareaHistorialRow[]>(initialHistorial ?? [])
  const [loading, setLoading] = useState(initialHistorial === undefined)
  const [error, setError] = useState<string | null>(null)
  const fetchedId = useRef<string | null>(initialHistorial !== undefined ? tareaId : null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const rows = await getTareaHistorial(tareaId)
      setHistorial(rows)
      fetchedId.current = tareaId
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar historial')
    } finally {
      setLoading(false)
    }
  }, [tareaId])

  useEffect(() => {
    if (fetchedId.current === tareaId) return
    void reload()
  }, [tareaId, reload])

  return { historial, loading, error, reload }
}
