import { useCallback, useEffect, useState } from 'react'

import { detectBrowser, type BrowserKind } from '@/lib/browser'
import {
  isPersistent,
  persistenceSupported,
  requestPersistentStorage,
  storageEstimate,
  type PersistenceRequestResult,
} from '@/lib/storage'

export type PersistenceStatus = 'checking' | 'persisted' | 'best-effort' | 'unsupported'

export interface PersistentStorageApi {
  browser: BrowserKind
  status: PersistenceStatus
  usage: number
  quota: number
  requesting: boolean
  lastResult: PersistenceRequestResult | null
  request: () => Promise<PersistenceRequestResult>
  refresh: () => Promise<void>
}

export function usePersistentStorage(): PersistentStorageApi {
  const [browser, setBrowser] = useState<BrowserKind>('other')
  const [status, setStatus] = useState<PersistenceStatus>('checking')
  const [usage, setUsage] = useState(0)
  const [quota, setQuota] = useState(0)
  const [requesting, setRequesting] = useState(false)
  const [lastResult, setLastResult] = useState<PersistenceRequestResult | null>(null)

  const refresh = useCallback(async () => {
    if (!persistenceSupported()) {
      setStatus('unsupported')
      return
    }
    const persisted = await isPersistent()
    setStatus(persisted === null ? 'unsupported' : persisted ? 'persisted' : 'best-effort')
    const estimate = await storageEstimate()
    if (estimate) {
      setUsage(estimate.usage)
      setQuota(estimate.quota)
    }
  }, [])

  useEffect(() => {
    void refresh()
    void detectBrowser().then(setBrowser)
  }, [refresh])

  useEffect(() => {
    // Browsers can grant persistence later (e.g. after installing the app), so
    // re-read the real state whenever the app becomes visible again.
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', onVisibilityChange)
    }
  }, [refresh])

  const request = useCallback(async (): Promise<PersistenceRequestResult> => {
    setRequesting(true)
    try {
      const result = await requestPersistentStorage()
      setLastResult(result)
      await refresh()
      return result
    } finally {
      setRequesting(false)
    }
  }, [refresh])

  return { browser, status, usage, quota, requesting, lastResult, request, refresh }
}
