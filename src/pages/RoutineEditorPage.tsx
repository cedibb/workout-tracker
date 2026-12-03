import { useLiveQuery } from 'dexie-react-hooks'
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  GripVertical,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { NumberField } from '@/components/ui/NumberField'
import { TextArea } from '@/components/ui/TextArea'
import { TextField } from '@/components/ui/TextField'
import { AddExerciseDialog } from '@/components/workout/AddExerciseDialog'
import { db } from '@/db/database'
import { useSettings } from '@/hooks/settingsContext'
import { cn } from '@/lib/cn'
import { createId } from '@/lib/id'
import { toDisplayWeight, toKilograms } from '@/lib/units'
import {
  createRoutine,
  deleteRoutine,
  setRoutineArchived,
  updateRoutine,
  type RoutineInput,
} from '@/services/routines'
import {
  EXERCISE_TYPE_LABELS,
  type ExerciseType,
  type MuscleGroup,
  type SetTarget,
} from '@/types'

interface DraftItem {
  key: string
  exerciseId: string
  name: string
  muscleGroup: MuscleGroup
  exerciseType: ExerciseType
  restSeconds: number
  notes: string
  setTargets: SetTarget[]
}

function defaultTargetsFor(type: ExerciseType): SetTarget[] {
  if (type === 'duration') {
    return [1, 2, 3].map(() => ({ reps: null, weight: null, duration: 60 }))
  }
  const reps = type === 'bodyweight-reps' ? 10 : 8
  return [1, 2, 3].map(() => ({ reps, weight: null, duration: null }))
}

export function RoutineEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { settings } = useSettings()
  const isNew = !id

  const routine = useLiveQuery(
    async () => (id ? ((await db.routines.get(id)) ?? null) : null),
    [id],
  )
  const storedItems = useLiveQuery(
    async () =>
      id ? db.routineExercises.where('routineId').equals(id).sortBy('position') : [],
    [id],
  )
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [items, setItems] = useState<DraftItem[]>([])
  const [initialized, setInitialized] = useState(isNew)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isNew || initialized) return
    if (routine === undefined || storedItems === undefined || exercises === undefined) return
    if (routine === null) {
      setInitialized(true)
      return
    }
    const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]))
    setName(routine.name)
    setDescription(routine.description)
    setItems(
      storedItems.map((item) => {
        const exercise = byId.get(item.exerciseId)
        return {
          key: item.id,
          exerciseId: item.exerciseId,
          name: exercise?.name ?? 'Missing exercise',
          muscleGroup: exercise?.primaryMuscleGroup ?? 'Other',
          exerciseType: exercise?.exerciseType ?? 'weight-reps',
          restSeconds: item.restSeconds,
          notes: item.notes,
          setTargets: item.setTargets.map((target) => ({ ...target })),
        }
      }),
    )
    setInitialized(true)
  }, [isNew, initialized, routine, storedItems, exercises])

  const updateItem = (key: string, patch: Partial<DraftItem>) => {
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    )
  }

  const updateTarget = (key: string, index: number, patch: Partial<SetTarget>) => {
    setItems((current) =>
      current.map((item) =>
        item.key === key
          ? {
              ...item,
              setTargets: item.setTargets.map((target, targetIndex) =>
                targetIndex === index ? { ...target, ...patch } : target,
              ),
            }
          : item,
      ),
    )
  }

  const addTarget = (key: string) => {
    setItems((current) =>
      current.map((item) =>
        item.key === key
          ? {
              ...item,
              setTargets: [
                ...item.setTargets,
                { ...(item.setTargets[item.setTargets.length - 1] ?? { reps: null, weight: null, duration: null }) },
              ],
            }
          : item,
      ),
    )
  }

  const removeTarget = (key: string, index: number) => {
    setItems((current) =>
      current.map((item) =>
        item.key === key && item.setTargets.length > 1
          ? { ...item, setTargets: item.setTargets.filter((_, i) => i !== index) }
          : item,
      ),
    )
  }

  const moveItem = (from: number, to: number) => {
    setItems((current) => {
      if (to < 0 || to >= current.length || from === to) return current
      const next = [...current]
      const [moved] = next.splice(from, 1)
      if (!moved) return current
      next.splice(to, 0, moved)
      return next
    })
  }

  const handleAddExercise = async (exerciseId: string) => {
    // A newly created exercise may not be in the live query yet; read it directly.
    const exercise =
      (exercises ?? []).find((item) => item.id === exerciseId) ??
      (await db.exercises.get(exerciseId))
    if (!exercise) throw new Error('Exercise not found')
    setItems((current) => [
      ...current,
      {
        key: createId(),
        exerciseId: exercise.id,
        name: exercise.name,
        muscleGroup: exercise.primaryMuscleGroup,
        exerciseType: exercise.exerciseType,
        restSeconds: exercise.defaultRestSeconds,
        notes: exercise.notes,
        setTargets: defaultTargetsFor(exercise.exerciseType),
      },
    ])
  }

  const valid = name.trim().length > 0 && items.length > 0

  const handleSave = async () => {
    if (busy) return
    if (!valid) {
      setError('Add a routine name and at least one exercise')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const payload: RoutineInput = {
        name,
        description,
        exercises: items.map((item) => ({
          exerciseId: item.exerciseId,
          restSeconds: item.restSeconds,
          notes: item.notes,
          setTargets: item.setTargets,
        })),
      }
      if (isNew) {
        await createRoutine(payload)
      } else if (id) {
        await updateRoutine(id, payload)
      }
      navigate('/routines')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save routine')
    } finally {
      setBusy(false)
    }
  }

  if (!isNew && routine === undefined) {
    return <p className="px-4 py-8 text-sm text-muted">Loading routine…</p>
  }

  if (!isNew && routine === null) {
    return (
      <div className="px-4 py-8">
        <p className="text-sm text-muted">This routine no longer exists.</p>
        <Button className="mt-3" onClick={() => navigate('/routines')}>
          Back to routines
        </Button>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={isNew ? 'New routine' : 'Edit routine'}
        backTo="/routines"
        actions={
          <Button size="sm" variant="primary" onClick={() => void handleSave()} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        }
      />

      <div className="space-y-4 px-4 py-4 pb-10">
        <Card className="space-y-3 p-4">
          <TextField
            label="Routine name"
            value={name}
            onChange={setName}
            placeholder="e.g. Upper body"
          />
          <TextArea
            label="Description"
            value={description}
            onChange={setDescription}
            placeholder="Optional"
            rows={2}
          />
        </Card>

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">
              Exercises
            </h2>
            <Button size="sm" onClick={() => setPickerOpen(true)}>
              <Plus size={14} /> Add
            </Button>
          </div>

          {items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-subtle px-4 py-8 text-center text-sm text-muted">
              No exercises yet. Add the first one to build this routine.
            </p>
          ) : (
            <ul className="space-y-2">
              {items.map((item, index) => (
                <li
                  key={item.key}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault()
                    if (dragIndex !== null) moveItem(dragIndex, index)
                    setDragIndex(null)
                  }}
                >
                  <Card className={cn('p-3', dragIndex === index && 'opacity-60')}>
                    <div className="flex items-start gap-2">
                      <div className="flex flex-col items-center gap-0.5 pt-0.5">
                        <div
                          draggable
                          onDragStart={() => setDragIndex(index)}
                          onDragEnd={() => setDragIndex(null)}
                          className="cursor-grab p-0.5 text-muted active:cursor-grabbing"
                          aria-hidden="true"
                        >
                          <GripVertical size={16} />
                        </div>
                        <button
                          type="button"
                          aria-label={`Move ${item.name} up`}
                          disabled={index === 0}
                          onClick={() => moveItem(index, index - 1)}
                          className="p-0.5 text-muted disabled:opacity-30"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${item.name} down`}
                          disabled={index === items.length - 1}
                          onClick={() => moveItem(index, index + 1)}
                          className="p-0.5 text-muted disabled:opacity-30"
                        >
                          <ArrowDown size={14} />
                        </button>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-content">{item.name}</p>
                            <p className="text-xs text-muted">
                              {item.muscleGroup} · {EXERCISE_TYPE_LABELS[item.exerciseType]}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() =>
                              setItems((current) =>
                                current.filter((entry) => entry.key !== item.key),
                              )
                            }
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:text-danger"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <NumberField
                            label="Rest (sec)"
                            value={item.restSeconds}
                            onChange={(value) => updateItem(item.key, { restSeconds: value ?? 0 })}
                            inputMode="numeric"
                            min={0}
                          />
                          <TextField
                            label="Exercise notes"
                            value={item.notes}
                            onChange={(value) => updateItem(item.key, { notes: value })}
                            placeholder="Optional"
                          />
                        </div>

                        <div className="mt-3">
                          <p className="mb-1 text-xs font-medium text-muted">Set targets</p>
                          <div className="space-y-1">
                            {item.setTargets.map((target, setIndex) => (
                              <div key={setIndex} className="flex items-center gap-1.5">
                                <span className="w-7 shrink-0 text-center text-xs tabular-nums text-muted">
                                  {setIndex + 1}
                                </span>
                                {item.exerciseType === 'weight-reps' && (
                                  <NumberField
                                    compact
                                    ariaLabel={`${item.name} set ${setIndex + 1} target weight`}
                                    value={
                                      target.weight === null
                                        ? null
                                        : Math.round(
                                            toDisplayWeight(target.weight, settings.weightUnit) * 100,
                                          ) / 100
                                    }
                                    onChange={(value) =>
                                      updateTarget(item.key, setIndex, {
                                        weight:
                                          value === null
                                            ? null
                                            : toKilograms(value, settings.weightUnit),
                                      })
                                    }
                                    placeholder={settings.weightUnit}
                                  />
                                )}
                                {item.exerciseType === 'duration' ? (
                                  <NumberField
                                    compact
                                    ariaLabel={`${item.name} set ${setIndex + 1} target seconds`}
                                    value={target.duration}
                                    onChange={(value) =>
                                      updateTarget(item.key, setIndex, { duration: value })
                                    }
                                    placeholder="sec"
                                    inputMode="numeric"
                                    min={0}
                                  />
                                ) : (
                                  <NumberField
                                    compact
                                    ariaLabel={`${item.name} set ${setIndex + 1} target reps`}
                                    value={target.reps}
                                    onChange={(value) =>
                                      updateTarget(item.key, setIndex, { reps: value })
                                    }
                                    placeholder="reps"
                                    inputMode="numeric"
                                    min={0}
                                  />
                                )}
                                <button
                                  type="button"
                                  aria-label={`Remove set ${setIndex + 1}`}
                                  disabled={item.setTargets.length <= 1}
                                  onClick={() => removeTarget(item.key, setIndex)}
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:text-danger disabled:opacity-30"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => addTarget(item.key)}
                            className="mt-1 flex h-8 items-center gap-1 text-xs font-medium text-accent"
                          >
                            <Plus size={13} /> Add set
                          </button>
                        </div>
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="text-xs text-muted">
          Rest times are stored per exercise. Editing this routine never changes workouts that were
          already recorded.
        </p>

        {!isNew && routine && (
          <div className="flex flex-col gap-2 pt-2">
            <Button
              block
              variant="ghost"
              onClick={async () => {
                await setRoutineArchived(routine.id, !routine.archived)
                navigate('/routines')
              }}
            >
              {routine.archived ? (
                <>
                  <ArchiveRestore size={16} /> Unarchive routine
                </>
              ) : (
                <>
                  <Archive size={16} /> Archive routine
                </>
              )}
            </Button>
            <Button
              block
              variant="ghost"
              className="text-danger"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={16} /> Delete routine
            </Button>
          </div>
        )}

        {error && (
          <p className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
      </div>

      <AddExerciseDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onAdd={handleAddExercise}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete routine?"
        description="The routine will be removed permanently. Completed workouts are kept."
        confirmLabel="Delete routine"
        danger
        onConfirm={async () => {
          if (id) {
            await deleteRoutine(id)
            navigate('/routines')
          }
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
