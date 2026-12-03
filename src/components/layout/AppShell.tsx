import { Outlet, useLocation } from 'react-router-dom'

import { cn } from '@/lib/cn'
import { BottomNav } from './BottomNav'
import { UpdateBanner } from './UpdateBanner'

export function AppShell() {
  const location = useLocation()
  const immersive = location.pathname.startsWith('/workout/active')

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col">
      <main className={cn('flex-1', !immersive && 'pb-[calc(3.5rem+env(safe-area-inset-bottom))]')}>
        <Outlet />
      </main>
      {!immersive && <BottomNav />}
      <UpdateBanner hidden={immersive} />
    </div>
  )
}
