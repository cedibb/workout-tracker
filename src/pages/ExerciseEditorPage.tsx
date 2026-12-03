import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { NumberField } from '@/components/ui/NumberField'
import { SelectField } from '@/components/ui/SelectField'
import { TextArea } from '@/components/ui/TextArea'
import { TextField } from '@/components/ui/TextField'
import { useSettings } from '@/hooks/settingsContext'
import { db } from '@/db/database'
import { cn } from '@/lib/cn'
import { createExercise, setExerciseArchived, updateExercise } from '@/services/exercises'
import {
  EXERCISE_TYPES,
  EXERCISE_TYPE_LABELS,
  MUSCLE_GROUPS,
  type ExerciseType,
  type MuscleGroup,
} from '@/types'

export function ExerciseEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { settings } = useSettings()
  const isNew = !id

  const exercise = useLiveQuery(
    async () => (id ? ((await db.exercises.get(id)) ?? null) : null),
    [id],
  )

  const [name, setName] = useState('')
  const [primary, setPrimary] = useState<MuscleGroup>('Chest')
  const [secondary, setSecondary] = useState<MuscleGroup[]>([])
  const [type, setType] = useState<ExerciseType>('weight-reps')
  const [rest, setRest] = useState<number | null>(settings.defaultRestSeconds)
  const [notes, setNotes] = useState('')
  const [initialized, setInitialized] = useState(isNew)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!exercise || initialized) return
    setName(exercise.name)
    setPrimary(exercise.primaryMuscleGroup)
    setSecondary(exercise.secondaryMuscleGroups)
    setType(exercise.exerciseType)
    setRest(exercise.defaultRestSeconds)
    setNotes(exercise.notes)
    setInitialized(true)
  }, [exercise, initialized])

  const toggleSecondary = (group: MuscleGroup) => {
    setSecondary((current) =>
      current.includes(group) ? current.filter((item) => item !== group) : [...current, group],
    )
  }

  const handleSave = async () => {
    if (busy) return
    setError(null)
    if (!name.trim()) {
      setError('Exercise name is required')
      return
    }
    setBusy(true)
    try {
      const input = {
        name,
        primaryMuscleGroup: primary,
        secondaryMuscleGroups: secondary.filter((group) => group !== primary),
        exerciseType: type,
        defaultRestSeconds: rest ?? 0,
        notes,
      }
      if (isNew) {
        await createExercise(input)
      } else if (id) {
        await updateExercise(id, input)
      }
      navigate('/exercises')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save exercise')
    } finally {
      setBusy(false)
    }
  }

  if (!isNew && exercise === undefined) {
    return <p className="px-4 py-8 text-sm text-muted">Loading exercise…</p>
  }

  if (!isNew && exercise === null) {
    return (
      <div className="px-4 py-8">
        <p className="text-sm text-muted">This exercise no longer exists.</p>
        <Button className="mt-3" onClick={() => navigate('/exercises')}>
          Back to exercises
        </Button>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={isNew ? 'New exercise' : 'Edit exercise'}
        backTo="/exercises"
        actions={
          <Button size="sm" variant="primary" onClick={() => void handleSave()} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        }
      />

      <div className="space-y-4 px-4 py-4">
        <Card className="space-y-3 p-4">
          <TextField label="Name" value={name} onChange={setName} placeholder="e.g. Bench press" />
          <SelectField
            label="Primary muscle group"
            value={primary}
            onChange={(value) => setPrimary(value as MuscleGroup)}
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
            hint={
              type === 'duration'
                ? 'Tracked in seconds, e.g. a plank hold.'
                : type === 'bodyweight-reps'
                  ? 'Tracked in repetitions without external weight.'
                  : 'Tracked with weight and repetitions.'
            }
          />
          <NumberField
            label="Default rest"
            value={rest}
            onChange={setRest}
            unit="sec"
            inputMode="numeric"
            min={0}
          />
          <TextArea
            label="Notes"
            value={notes}
            onChange={setNotes}
            placeholder="Optional technique notes"
            rows={3}
          />
        </Card>

        <Card className="p-4">
          <h2 className="text-sm font-medium text-muted">Secondary muscle groups</h2>
          <p className="mt-1 text-xs text-muted">
            Optional. Volume and set counts are attributed to the primary muscle group only.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {MUSCLE_GROUPS.filter((group) => group !== primary).map((group) => (
              <button
                key={group}
                type="button"
                onClick={() => toggleSecondary(group)}
                aria-pressed={secondary.includes(group)}
                className={cn(
                  'h-9 rounded-full border px-3 text-xs font-medium transition-colors',
                  secondary.includes(group)
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-subtle text-muted hover:text-content',
                )}
              >
                {group}
              </button>
            ))}
          </div>
        </Card>

        {!isNew && exercise && (
          <Button
            block
            variant="ghost"
            className="text-danger"
            onClick={async () => {
              await setExerciseArchived(exercise.id, !exercise.archived)
              navigate('/exercises')
            }}
          >
            {exercise.archived ? 'Unarchive exercise' : 'Archive exercise'}
          </Button>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    </div>
  )
}
