import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  allowedNegocioIdsOrThrow,
  assertNegocioAccess,
  assertNegocioCodigoAccess,
  getSessionAccess,
} from '@/lib/auth/access'

export async function GET(req: NextRequest) {
  try {
    const access = await getSessionAccess()
    if (!access) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const negocio = searchParams.get('negocio')
    const categoria = searchParams.get('categoria')
    const q = searchParams.get('q')
    const parent = searchParams.get('parent')
    const scopeParam = searchParams.get('scope')

    const scope = allowedNegocioIdsOrThrow(access)
    const supabase = createAdminClient()
    let query = supabase
      .from('documentos')
      .select('*, negocios(codigo, nombre)')
      .order('es_carpeta', { ascending: false })
      .order('nombre')

    if (q?.trim()) {
      const term = q.trim().replace(/[%_,.()]/g, ' ').trim()
      if (term) {
        query = query.or(`nombre.ilike.%${term}%,categoria.ilike.%${term}%`)
      }
    } else if (scopeParam === 'all') {
      // Todos los ítems del negocio (p. ej. picker de adjuntos)
    } else if (!parent || parent === 'root') {
      query = query.is('onedrive_parent_id', null)
    } else {
      query = query.eq('onedrive_parent_id', parent)
    }

    if (categoria?.trim()) {
      query = query.eq('categoria', categoria.trim())
    }

    if (negocio?.trim()) {
      const value = negocio.trim()
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
      if (isUuid) {
        await assertNegocioAccess(value)
        query = query.eq('negocio_id', value)
      } else {
        await assertNegocioCodigoAccess(value)
        const { data: neg } = await supabase
          .from('negocios')
          .select('id')
          .eq('codigo', value.toUpperCase())
          .maybeSingle()
        if (!neg) return NextResponse.json({ documentos: [] })
        query = query.eq('negocio_id', neg.id)
      }
    } else if (scope !== 'all') {
      query = query.in('negocio_id', scope)
    }

    const { data, error } = await query
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ documentos: data ?? [] })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Error al listar documentos'
    const status =
      msg.includes('acceso') || msg.includes('sesión') || msg.includes('negocios asignados')
        ? 403
        : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
