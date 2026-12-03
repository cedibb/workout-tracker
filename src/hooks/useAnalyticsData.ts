import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'

import { db } from '@/db/database'
import type { AnalyticsData } from '@/lib/analytics'

export function useAnalyticsData(): { data: AnalyticsData; isLoading: boolean } {
  const sessions = useLiveQuery(
    () => db.workoutSessions.where('status').equals('completed').toArray(),
    [],
  )
  const exercises = useLiveQuery(() => db.workoutExercises.toArray(), [])
  const sets = useLiveQuery(() => db.workoutSets.toArray(), [])

  const data = useMemo<AnalyticsData>(
    () => ({ sessions: sessions ?? [], exercises: exercises ?? [], sets: sets ?? [] }),
    [sessions, exercises, sets],
  )

  return {
    data,
    isLoading: sessions === undefined || exercises === undefined || sets === undefined,
  }
}
