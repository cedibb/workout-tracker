import { BarChart3, ClipboardList, Dumbbell, History, Settings } from 'lucide-react'
import { NavLink } from 'react-router-dom'

import { cn } from '@/lib/cn'

const ITEMS = [
  { to: '/workout', label: 'Workout', icon: Dumbbell },
  { to: '/routines', label: 'Routines', icon: ClipboardList },
  { to: '/history', label: 'History', icon: History },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function BottomNav() {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-30 pb-safe"
    >
      <div className="mx-auto max-w-2xl border-t border-subtle bg-surface/95 backdrop-blur">
        <ul className="grid grid-cols-5">
          {ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                    isActive ? 'text-accent' : 'text-muted hover:text-content',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon size={20} strokeWidth={isActive ? 2.4 : 1.8} aria-hidden />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
