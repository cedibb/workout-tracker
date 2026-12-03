import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'

import { getLastPerformance, type PreviousPerformance } from '@/services/workouts'

export type PreviousPerformanceMap = Record<string, PreviousPerformance | null>

export function usePreviousPerformances(exerciseIds: string[]): PreviousPerformanceMap {
  const key = exerciseIds.join(',')

  const result = useLiveQuery<PreviousPerformanceMap>(async () => {
    if (!key) return {}
    const entries: PreviousPerformanceMap = {}
    for (const exerciseId of key.split(',')) {
      entries[exerciseId] = await getLastPerformance(exerciseId)
    }
    return entries
  }, [key])

  return useMemo<PreviousPerformanceMap>(() => result ?? {}, [result])
}
