'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getTareas } from '../lib/actions'
import type { TareaRow } from '../types'

export function useTareas(negocioId: string, initialTareas?: TareaRow[]) {
  const key = negocioId || ''
  const [tareas, setTareas] = useState<TareaRow[]>(initialTareas ?? [])
  const [loading, setLoading] = useState(initialTareas === undefined)
  const [error, setError] = useState<string | null>(null)
  const fetchedKey = useRef<string | null>(initialTareas !== undefined ? key : null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const rows = await getTareas(negocioId || null)
      setTareas(rows)
      fetchedKey.current = negocioId || ''
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar tareas')
    } finally {
      setLoading(false)
    }
  }, [negocioId])

  useEffect(() => {
    if (fetchedKey.current === key) return
    void reload()
  }, [key, reload])

  return { tareas, loading, error, reload, setTareas }
}
