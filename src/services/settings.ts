import { db } from '@/db/database'
import { DEFAULT_SETTINGS, type AppSettings } from '@/types'

export async function getSettings(): Promise<AppSettings> {
  const stored = await db.settings.get('app')
  if (!stored) {
    await db.settings.put(DEFAULT_SETTINGS)
    return DEFAULT_SETTINGS
  }
  return { ...DEFAULT_SETTINGS, ...stored, id: 'app' }
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'id'>>,
): Promise<AppSettings> {
  const current = await getSettings()
  const next: AppSettings = { ...current, ...patch, id: 'app' }
  await db.settings.put(next)
  return next
}
