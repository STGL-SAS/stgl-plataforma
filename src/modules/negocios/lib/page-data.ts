'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { allowedNegocioIdsOrThrow, requireSessionAccess } from '@/lib/auth/access'
import { isMsGraphConnected } from '@/lib/msgraph'
import type { NegocioOption } from '@/modules/documentos/lib/tipos'
import { getNegociosTareas, getSociosTareas } from '@/modules/tareas/lib/actions'
import type { NegocioOption as TareaNegocioOption, SocioOption } from '@/modules/tareas/types'
import { getNegocioBySlug, type NegocioRecord } from './queries'

export type NegocioPageContext = {
  negocio: NegocioRecord
  negociosTareas: TareaNegocioOption[]
  sociosTareas: SocioOption[]
  negociosDocumentos: NegocioOption[]
  documentosConnected: boolean
  documentosCanImport: boolean
  categoriasDocumentos: string[]
}

export async function getNegocioByCodigo(codigo: string): Promise<NegocioRecord | null> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('negocios')
    .select('id, codigo, nombre, estado')
    .eq('codigo', codigo)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  return {
    id: data.id as string,
    codigo: data.codigo as string,
    nombre: data.nombre as string,
    estado: data.estado as string,
  }
}

export async function getDocumentosContext(): Promise<{
  negociosDocumentos: NegocioOption[]
  documentosConnected: boolean
  documentosCanImport: boolean
  categoriasDocumentos: string[]
}> {
  const access = await requireSessionAccess()
  const scope = allowedNegocioIdsOrThrow(access)
  const documentosCanImport = access.isSuperadmin

  const supabase = createAdminClient()
  let negQuery = supabase
    .from('negocios')
    .select('id, codigo, nombre, onedrive_root_folder_id')
    .order('codigo')
  if (scope !== 'all') negQuery = negQuery.in('id', scope)

  let catQuery = supabase.from('documentos').select('categoria').limit(80)
  if (scope !== 'all') catQuery = catQuery.in('negocio_id', scope)

  const [graphResult, negResult, catResult] = await Promise.all([
    isMsGraphConnected().catch(() => false),
    negQuery,
    catQuery,
  ])

  const negociosDocumentos: NegocioOption[] = (negResult.data ?? []).map((n) => ({
    id: n.id as string,
    codigo: n.codigo as string,
    nombre: n.nombre as string,
    onedrive_root_folder_id: (n.onedrive_root_folder_id as string | null) ?? null,
  }))

  const cats = [
    ...new Set((catResult.data ?? []).map((r) => r.categoria as string).filter(Boolean)),
  ].sort()
  const categoriasDocumentos =
    cats.length > 0 ? cats : ['general', 'STGL / general']

  return {
    negociosDocumentos,
    documentosConnected: Boolean(graphResult),
    documentosCanImport,
    categoriasDocumentos,
  }
}

/** Solo lo necesario para formularios de tareas (sin Graph/documentos). */
export async function getNegocioTareasContext(slug: string): Promise<{
  negocio: NegocioRecord
  negociosTareas: TareaNegocioOption[]
  sociosTareas: SocioOption[]
} | null> {
  const negocio = await getNegocioBySlug(slug)
  if (!negocio) return null
  try {
    const [neg, soc] = await Promise.all([getNegociosTareas(), getSociosTareas()])
    return {
      negocio,
      negociosTareas: neg as TareaNegocioOption[],
      sociosTareas: soc as SocioOption[],
    }
  } catch {
    return { negocio, negociosTareas: [], sociosTareas: [] }
  }
}

export async function getNegocioPageContext(slug: string): Promise<NegocioPageContext | null> {
  const negocio = await getNegocioBySlug(slug)
  if (!negocio) return null

  const [tareasCtx, docsCtx] = await Promise.all([
    (async () => {
      try {
        const [neg, soc] = await Promise.all([getNegociosTareas(), getSociosTareas()])
        return {
          negociosTareas: neg as TareaNegocioOption[],
          sociosTareas: soc as SocioOption[],
        }
      } catch {
        return { negociosTareas: [] as TareaNegocioOption[], sociosTareas: [] as SocioOption[] }
      }
    })(),
    getDocumentosContext(),
  ])

  return { negocio, ...tareasCtx, ...docsCtx }
}

export async function getNegocioContextByCodigo(
  codigo: string
): Promise<(NegocioPageContext & { negocio: NegocioRecord }) | null> {
  const negocio = await getNegocioByCodigo(codigo)
  if (!negocio) return null

  const [tareasCtx, docsCtx] = await Promise.all([
    (async () => {
      try {
        const [neg, soc] = await Promise.all([getNegociosTareas(), getSociosTareas()])
        return {
          negociosTareas: neg as TareaNegocioOption[],
          sociosTareas: soc as SocioOption[],
        }
      } catch {
        return { negociosTareas: [] as TareaNegocioOption[], sociosTareas: [] as SocioOption[] }
      }
    })(),
    getDocumentosContext(),
  ])

  return { negocio, ...tareasCtx, ...docsCtx }
}
