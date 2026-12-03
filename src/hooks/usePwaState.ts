import { useSyncExternalStore } from 'react'

import {
  applyPwaUpdate,
  dismissPwaUpdate,
  getPwaState,
  subscribePwa,
  type PwaState,
} from '@/lib/pwa'

export function usePwaState(): PwaState & { applyUpdate: () => Promise<void>; dismiss: () => void } {
  const state = useSyncExternalStore(subscribePwa, getPwaState, getPwaState)
  return { ...state, applyUpdate: applyPwaUpdate, dismiss: dismissPwaUpdate }
}
