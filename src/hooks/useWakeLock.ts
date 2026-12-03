import { useEffect } from 'react'

/**
 * Keeps the screen awake while `enabled` is true. Browsers may deny or drop
 * the lock (e.g. when the tab is hidden); the hook re-requests on visibility.
 */
export function useWakeLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return

    let sentinel: WakeLockSentinel | null = null
    let disposed = false

    const request = async () => {
      try {
        sentinel = await navigator.wakeLock.request('screen')
        sentinel.addEventListener('release', () => {
          sentinel = null
        })
        if (disposed) await sentinel.release()
      } catch {
        // The wake lock is an optional enhancement; ignore denials.
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && sentinel === null && !disposed) {
        void request()
      }
    }

    void request()
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onVisibilityChange)
      void sentinel?.release().catch(() => undefined)
    }
  }, [enabled])
}
