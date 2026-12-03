import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { NumberField } from '@/components/ui/NumberField'
import { SelectField } from '@/components/ui/SelectField'
import { TextField } from '@/components/ui/TextField'
import { db } from '@/db/database'
import { createExercise } from '@/services/exercises'
import {
  EXERCISE_TYPES,
  EXERCISE_TYPE_LABELS,
  MUSCLE_GROUPS,
  type ExerciseType,
  type MuscleGroup,
} from '@/types'

export interface AddExerciseDialogProps {
  open: boolean
  onClose: () => void
  onAdd: (exerciseId: string) => Promise<void>
}

export function AddExerciseDialog({ open, onClose, onAdd }: AddExerciseDialogProps) {
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [muscle, setMuscle] = useState<MuscleGroup>('Chest')
  const [type, setType] = useState<ExerciseType>('weight-reps')
  const [rest, setRest] = useState<number | null>(90)
  const [error, setError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return (exercises ?? [])
      .filter((exercise) => !exercise.archived)
      .filter((exercise) => !term || exercise.name.toLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [exercises, query])

  const reset = () => {
    setQuery('')
    setCreating(false)
    setName('')
    setError(null)
    setBusyId(null)
  }

  const handleAdd = async (exerciseId: string) => {
    setBusyId(exerciseId)
    setError(null)
    try {
      await onAdd(exerciseId)
      reset()
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not add exercise')
    } finally {
      setBusyId(null)
    }
  }

  const handleCreate = async () => {
    if (!name.trim()) {
      setError('Exercise name is required')
      return
    }
    try {
      const created = await createExercise({
        name,
        primaryMuscleGroup: muscle,
        secondaryMuscleGroups: [],
        exerciseType: type,
        defaultRestSeconds: rest ?? 0,
        notes: '',
      })
      await handleAdd(created.id)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create exercise')
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add exercise">
      {creating ? (
        <div className="space-y-3">
          <TextField
            label="Name"
            value={name}
            onChange={setName}
            placeholder="e.g. Incline press"
            autoFocus
          />
          <SelectField
            label="Primary muscle group"
            value={muscle}
            onChange={(value) => setMuscle(value as MuscleGroup)}
            options={MUSCLE_GROUPS.map((group) => ({ value: group, label: group }))}
          />
          <SelectField
            label="Type"
            value={type}
            onChange={(value) => setType(value as ExerciseType)}
            options={EXERCISE_TYPES.map((value) => ({
              value,
              label: EXERCISE_TYPE_LABELS[value],
            }))}
          />
          <NumberField
            label="Default rest (seconds)"
            value={rest}
            onChange={setRest}
            inputMode="numeric"
            min={0}
          />
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex gap-2">
            <Button block onClick={() => setCreating(false)}>
              Back
            </Button>
            <Button block variant="primary" onClick={() => void handleCreate()}>
              Create & add
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search size={16} className="absolute inset-y-0 left-3 my-auto text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search exercises"
              aria-label="Search exercises"
              className="h-11 w-full rounded-xl border border-subtle bg-raised pl-9 pr-3 text-base"
            />
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}

          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-muted">
                No exercises match your search.
              </li>
            ) : (
              filtered.map((exercise) => (
                <li key={exercise.id}>
                  <button
                    type="button"
                    onClick={() => void handleAdd(exercise.id)}
                    disabled={busyId !== null}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left hover:bg-raised disabled:opacity-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-content">
                        {exercise.name}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {exercise.primaryMuscleGroup} · {EXERCISE_TYPE_LABELS[exercise.exerciseType]}
                      </span>
                    </span>
                    {busyId === exercise.id ? (
                      <span className="text-xs text-muted">Adding…</span>
                    ) : (
                      <Plus size={16} className="shrink-0 text-accent" />
                    )}
                  </button>
                </li>
              ))
            )}
          </ul>

          <Button block variant="secondary" onClick={() => setCreating(true)}>
            <Plus size={16} /> New exercise
          </Button>
        </div>
      )}
    </Modal>
  )
}
