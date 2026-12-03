import { RefreshCw, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'

import { usePwaState } from '@/hooks/usePwaState'
import { Button } from '@/components/ui/Button'

export function UpdateBanner({ hidden = false }: { hidden?: boolean }) {
  const { needRefresh, offlineReady, applyUpdate, dismiss } = usePwaState()
  const [dismissed, setDismissed] = useState(false)
  const [offlineDismissed, setOfflineDismissed] = useState(false)

  useEffect(() => {
    if (!offlineReady) return
    const timeout = window.setTimeout(() => setOfflineDismissed(true), 5000)
    return () => window.clearTimeout(timeout)
  }, [offlineReady])

  if (hidden) return null

  if (needRefresh && !dismissed) {
    return (
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 px-3">
        <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-xl border border-subtle bg-raised px-3 py-2 shadow-lg">
          <RefreshCw size={16} className="shrink-0 text-accent" />
          <p className="min-w-0 flex-1 text-xs text-muted">
            A new version is available. Finish your workout before updating.
          </p>
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              void applyUpdate()
            }}
          >
            Update
          </Button>
          <button
            type="button"
            onClick={() => {
              setDismissed(true)
              dismiss()
            }}
            className="text-xs text-muted underline-offset-2 hover:underline"
          >
            Later
          </button>
        </div>
      </div>
    )
  }

  if (offlineReady && !offlineDismissed) {
    return (
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 px-3">
        <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-xl border border-subtle bg-raised px-3 py-2 text-xs text-muted shadow-lg">
          <WifiOff size={14} className="text-accent" />
          Ready to work offline.
        </div>
      </div>
    )
  }

  return null
}
