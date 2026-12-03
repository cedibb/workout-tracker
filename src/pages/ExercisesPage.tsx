import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, ArchiveRestore, Dumbbell, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Toggle } from '@/components/ui/Toggle'
import { db } from '@/db/database'
import { setExerciseArchived } from '@/services/exercises'
import { EXERCISE_TYPE_LABELS } from '@/types'

export function ExercisesPage() {
  const navigate = useNavigate()
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), [])
  const [query, setQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return (exercises ?? [])
      .filter((exercise) => showArchived || !exercise.archived)
      .filter((exercise) => !term || exercise.name.toLowerCase().includes(term))
  }, [exercises, query, showArchived])

  return (
    <div>
      <PageHeader
        title="Exercises"
        backTo="/routines"
        actions={
          <Button size="sm" variant="primary" onClick={() => navigate('/exercises/new')}>
            <Plus size={16} /> New
          </Button>
        }
      />

      <div className="space-y-3 px-4 py-4">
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

        <Toggle
          checked={showArchived}
          onChange={setShowArchived}
          label="Show archived exercises"
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Dumbbell size={28} />}
            title={query ? 'No matches' : 'No exercises yet'}
            description={
              query
                ? 'Try a different search term.'
                : 'Create exercises to build your routines.'
            }
            action={
              !query ? (
                <Button variant="primary" onClick={() => navigate('/exercises/new')}>
                  Create exercise
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="space-y-2">
            {filtered.map((exercise) => (
              <li key={exercise.id}>
                <Card className="flex items-center gap-2 px-3 py-2.5">
                  <Link
                    to={`/exercises/${exercise.id}`}
                    className="min-w-0 flex-1 py-1"
                    aria-label={`Edit ${exercise.name}`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium text-content">{exercise.name}</span>
                      {exercise.archived && (
                        <span className="shrink-0 rounded bg-subtle px-1.5 py-0.5 text-[10px] text-muted">
                          Archived
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      {exercise.primaryMuscleGroup} ·{' '}
                      {EXERCISE_TYPE_LABELS[exercise.exerciseType]} · {exercise.defaultRestSeconds}s
                      rest
                    </span>
                    {exercise.notes && (
                      <span className="mt-0.5 line-clamp-1 block text-xs text-muted/80">
                        {exercise.notes}
                      </span>
                    )}
                  </Link>
                  <button
                    type="button"
                    onClick={() => void setExerciseArchived(exercise.id, !exercise.archived)}
                    aria-label={exercise.archived ? 'Unarchive exercise' : 'Archive exercise'}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-content"
                  >
                    {exercise.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />}
                  </button>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
