import { useEffect, useState } from 'react'

export function useNow(intervalMs = 1000, enabled = true): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!enabled) return
    const tick = () => setNow(Date.now())
    // Refresh immediately (asynchronously) when the clock becomes active again.
    const timeout = window.setTimeout(tick, 0)
    const interval = window.setInterval(tick, intervalMs)
    return () => {
      window.clearTimeout(timeout)
      window.clearInterval(interval)
    }
  }, [intervalMs, enabled])

  return now
}
