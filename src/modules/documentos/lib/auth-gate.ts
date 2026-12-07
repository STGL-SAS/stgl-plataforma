import { getSessionAccess } from '@/lib/auth/access'

/**
 * OneDrive / sync: solo superadmin con sesión.
 */
export async function assertCanManageOneDrive(): Promise<{ userId: string | null }> {
  const access = await getSessionAccess()
  if (!access) {
    throw new Error('Debes iniciar sesión.')
  }
  if (!access.isSuperadmin) {
    throw new Error('Solo superadmin puede conectar o administrar OneDrive.')
  }
  return { userId: access.userId }
}

/** Mismo criterio que assertCanManageOneDrive, para ocultar acciones en UI. */
export async function canManageOneDriveUi(): Promise<boolean> {
  try {
    await assertCanManageOneDrive()
    return true
  } catch {
    return false
  }
}
