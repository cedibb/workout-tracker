import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { AppShell } from '@/components/layout/AppShell'
import { ActiveWorkoutPage } from '@/pages/ActiveWorkoutPage'
import { ExerciseEditorPage } from '@/pages/ExerciseEditorPage'
import { ExercisesPage } from '@/pages/ExercisesPage'
import { HistoryPage } from '@/pages/HistoryPage'
import { RoutineEditorPage } from '@/pages/RoutineEditorPage'
import { RoutinesPage } from '@/pages/RoutinesPage'
import { SessionDetailPage } from '@/pages/SessionDetailPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { WorkoutPage } from '@/pages/WorkoutPage'

// Chart.js only ships with the analytics bundle.
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })),
)

export function App() {
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm text-muted">Loading…</p>}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/workout" replace />} />
          <Route path="/workout" element={<WorkoutPage />} />
          <Route path="/workout/active" element={<ActiveWorkoutPage />} />
          <Route path="/routines" element={<RoutinesPage />} />
          <Route path="/routines/new" element={<RoutineEditorPage />} />
          <Route path="/routines/:id" element={<RoutineEditorPage />} />
          <Route path="/exercises" element={<ExercisesPage />} />
          <Route path="/exercises/new" element={<ExerciseEditorPage />} />
          <Route path="/exercises/:id" element={<ExerciseEditorPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/history/:id" element={<SessionDetailPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/workout" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
