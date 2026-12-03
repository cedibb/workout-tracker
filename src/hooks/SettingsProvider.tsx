import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, type ReactNode } from 'react'

import { db } from '@/db/database'
import { getSettings, updateSettings } from '@/services/settings'
import { DEFAULT_SETTINGS, type AppSettings } from '@/types'
import { SettingsContext, type SettingsContextValue } from './settingsContext'

function resolveTheme(preference: AppSettings['theme']): 'light' | 'dark' {
  if (preference === 'system' && typeof window !== 'undefined') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return preference === 'light' ? 'light' : 'dark'
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const stored = useLiveQuery(() => db.settings.get('app'), [])

  const settings = useMemo<AppSettings>(
    () => ({ ...DEFAULT_SETTINGS, ...(stored ?? {}), id: 'app' }),
    [stored],
  )

  useEffect(() => {
    if (stored === undefined) void getSettings()
  }, [stored])

  useEffect(() => {
    const apply = () => {
      const theme = resolveTheme(settings.theme)
      document.documentElement.dataset.theme = theme
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', theme === 'dark' ? '#0b0c0e' : '#f2f3f5')
    }
    apply()
    if (settings.theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings.theme])

  const update = useCallback(
    (patch: Partial<Omit<AppSettings, 'id'>>) => updateSettings(patch).then(() => undefined),
    [],
  )

  const value = useMemo<SettingsContextValue>(
    () => ({ settings, loaded: stored !== undefined, update }),
    [settings, stored, update],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}
