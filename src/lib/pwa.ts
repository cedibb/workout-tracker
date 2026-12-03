import { registerSW } from 'virtual:pwa-register'

export interface PwaState {
  needRefresh: boolean
  offlineReady: boolean
}

type Listener = (state: PwaState) => void

let registered = false
let state: PwaState = { needRefresh: false, offlineReady: false }
const listeners = new Set<Listener>()
let updateServiceWorker: ((reloadPage?: boolean) => Promise<void>) | null = null

function emit(): void {
  for (const listener of listeners) listener(state)
}

export function initPwa(): void {
  if (registered || typeof window === 'undefined') return
  registered = true
  updateServiceWorker = registerSW({
    immediate: true,
    onNeedRefresh() {
      state = { ...state, needRefresh: true }
      emit()
    },
    onOfflineReady() {
      state = { ...state, offlineReady: true }
      emit()
    },
  })
}

export function subscribePwa(listener: Listener): () => void {
  listeners.add(listener)
  listener(state)
  return () => {
    listeners.delete(listener)
  }
}

export function getPwaState(): PwaState {
  return state
}

/** Applies the waiting service worker and reloads only on explicit user action. */
export async function applyPwaUpdate(): Promise<void> {
  await updateServiceWorker?.(true)
}

export function dismissPwaUpdate(): void {
  state = { ...state, needRefresh: false }
  emit()
}
