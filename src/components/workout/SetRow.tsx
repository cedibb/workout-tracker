import { Check } from 'lucide-react'

import { NumberField } from '@/components/ui/NumberField'
import { cn } from '@/lib/cn'
import { toDisplayWeight, toKilograms } from '@/lib/units'
import type { WeightUnit, WorkoutExercise, WorkoutSet } from '@/types'
import { setGridColumns } from './setGrid'

export interface SetRowProps {
  exercise: WorkoutExercise
  set: WorkoutSet
  unit: WeightUnit
  onToggle: (completed: boolean) => void
  onChangeWeight?: (kg: number | null) => void
  onChangeReps?: (reps: number | null) => void
  onChangeDuration?: (seconds: number | null) => void
}

export function SetRow({
  exercise,
  set,
  unit,
  onToggle,
  onChangeWeight,
  onChangeReps,
  onChangeDuration,
}: SetRowProps) {
  const weighted = exercise.exerciseTypeSnapshot === 'weight-reps'
  const timed = exercise.exerciseTypeSnapshot === 'duration'
  const displayWeight =
    set.actualWeight === null ? null : Math.round(toDisplayWeight(set.actualWeight, unit) * 100) / 100

  return (
    <div
      className={cn(
        'grid items-center gap-1.5 rounded-lg px-1 py-1',
        setGridColumns(exercise),
        set.completed && 'bg-accent-soft/50',
      )}
    >
      <span className="text-center text-sm tabular-nums text-muted">{set.setNumber}</span>

      {weighted && (
        <NumberField
          compact
          ariaLabel={`Set ${set.setNumber} weight`}
          value={displayWeight}
          placeholder={unit}
          inputMode="decimal"
          min={0}
          onChange={(value) => onChangeWeight?.(value === null ? null : toKilograms(value, unit))}
        />
      )}

      {timed ? (
        <NumberField
          compact
          ariaLabel={`Set ${set.setNumber} duration in seconds`}
          value={set.actualDuration}
          placeholder="sec"
          inputMode="numeric"
          min={0}
          onChange={(value) => onChangeDuration?.(value)}
        />
      ) : (
        <NumberField
          compact
          ariaLabel={`Set ${set.setNumber} reps`}
          value={set.actualReps}
          placeholder="reps"
          inputMode="numeric"
          min={0}
          onChange={(value) => onChangeReps?.(value)}
        />
      )}

      <button
        type="button"
        aria-label={
          set.completed ? `Undo set ${set.setNumber}` : `Complete set ${set.setNumber}`
        }
        aria-pressed={set.completed}
        onClick={() => onToggle(!set.completed)}
        className={cn(
          'flex h-11 w-11 items-center justify-center rounded-xl border transition-colors',
          set.completed
            ? 'border-accent bg-accent text-accent-fg'
            : 'border-subtle bg-raised text-muted hover:border-accent/60 hover:text-accent',
        )}
      >
        <Check size={20} strokeWidth={set.completed ? 3 : 2} />
      </button>
    </div>
  )
}
