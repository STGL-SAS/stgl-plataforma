import {
  fetchDriveDelta,
  getStoredDeltaLink,
  GraphRequestError,
  saveDeltaLink,
} from '@/lib/msgraph'
import { procesarEliminacionesSync } from '@/modules/documentos/lib/delete-documento'
import {
  encontrarHuerfanosOneDrive,
  importarDesdeOneDrive,
  type ImportarOneDriveResult,
} from '@/modules/documentos/lib/importar-onedrive'

export type SincronizarOneDriveResult = Omit<ImportarOneDriveResult, 'seenOnedriveIds'> & {
  documentos_eliminados: number
  tareas_actualizadas: number
  omitidos: number
  eliminaciones_detectadas: number
  eliminaciones_por_delta: number
  eliminaciones_por_reconciliacion: number
}

async function sincronizarOneDriveEliminacionesPorDelta(): Promise<{
  documentos_eliminados: number
  tareas_actualizadas: number
  omitidos: number
  eliminaciones_detectadas: number
}> {
  let storedLink: string | null = null
  try {
    storedLink = await getStoredDeltaLink()
  } catch {
    // Columna drive_delta_link ausente u otro error: se sigue con reconciliación por walk.
    return {
      documentos_eliminados: 0,
      tareas_actualizadas: 0,
      omitidos: 0,
      eliminaciones_detectadas: 0,
    }
  }

  let deltaResult
  try {
    deltaResult = await fetchDriveDelta(storedLink)
  } catch (e) {
    if (e instanceof GraphRequestError && (e.status === 410 || e.status === 404)) {
      deltaResult = await fetchDriveDelta(null)
    } else {
      throw e
    }
  }

  const syncResult = await procesarEliminacionesSync(deltaResult.deletedOnedriveIds)

  if (deltaResult.deltaLink) {
    try {
      await saveDeltaLink(deltaResult.deltaLink)
    } catch {
      // No bloquear el sync si no se puede persistir el checkpoint.
    }
  }

  return {
    ...syncResult,
    eliminaciones_detectadas: deltaResult.deletedOnedriveIds.length,
  }
}

/** Importa novedades + refleja eliminaciones (delta Graph + reconciliación por walk). */
export async function sincronizarOneDrive(userId: string | null): Promise<SincronizarOneDriveResult> {
  const importResult = await importarDesdeOneDrive(userId)
  const { seenOnedriveIds, ...importPublic } = importResult

  const orphanIds = await encontrarHuerfanosOneDrive(importResult.roots, seenOnedriveIds)
  const reconResult = await procesarEliminacionesSync(orphanIds)

  let deltaResult = {
    documentos_eliminados: 0,
    tareas_actualizadas: 0,
    omitidos: 0,
    eliminaciones_detectadas: 0,
  }
  try {
    deltaResult = await sincronizarOneDriveEliminacionesPorDelta()
  } catch {
    // Delta puede fallar; la reconciliación por walk ya cubre borrados visibles.
  }

  return {
    ...importPublic,
    documentos_eliminados: reconResult.documentos_eliminados + deltaResult.documentos_eliminados,
    tareas_actualizadas: reconResult.tareas_actualizadas + deltaResult.tareas_actualizadas,
    omitidos: reconResult.omitidos + deltaResult.omitidos,
    eliminaciones_detectadas:
      orphanIds.length + deltaResult.eliminaciones_detectadas,
    eliminaciones_por_delta: deltaResult.eliminaciones_detectadas,
    eliminaciones_por_reconciliacion: orphanIds.length,
  }
}
