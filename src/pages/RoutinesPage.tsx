import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, ArchiveRestore, Copy, Dumbbell, Plus, Trash2, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { ImportDialog } from '@/components/data/ImportDialog'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { db } from '@/db/database'
import { deleteRoutine, duplicateRoutine, setRoutineArchived } from '@/services/routines'
import type { Routine } from '@/types'

export function RoutinesPage() {
  const navigate = useNavigate()
  const routines = useLiveQuery(() => db.routines.orderBy('updatedAt').reverse().toArray(), [])
  const routineExercises = useLiveQuery(() => db.routineExercises.toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const [pendingDelete, setPendingDelete] = useState<Routine | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const exerciseNames = useMemo(() => {
    const map = new Map((exercises ?? []).map((exercise) => [exercise.id, exercise.name]))
    return map
  }, [exercises])

  const active = (routines ?? []).filter((routine) => !routine.archived)
  const archived = (routines ?? []).filter((routine) => routine.archived)

  const itemsFor = (routineId: string) =>
    (routineExercises ?? [])
      .filter((item) => item.routineId === routineId)
      .sort((a, b) => a.position - b.position)

  const renderCard = (routine: Routine, isArchived: boolean) => {
    const items = itemsFor(routine.id)
    const preview = items
      .slice(0, 3)
      .map((item) => exerciseNames.get(item.exerciseId) ?? 'Missing exercise')
      .join(', ')
    return (
      <Card key={routine.id} className="px-3 py-2.5">
        <div className="flex items-center gap-2">
          <Link
            to={`/routines/${routine.id}`}
            className="min-w-0 flex-1 py-1"
            aria-label={`Edit ${routine.name}`}
          >
            <span className="truncate font-medium text-content">{routine.name}</span>
            <span className="mt-0.5 block truncate text-xs text-muted">
              {items.length} {items.length === 1 ? 'exercise' : 'exercises'}
              {preview ? ` · ${preview}` : ''}
            </span>
            {routine.description && (
              <span className="mt-0.5 line-clamp-1 block text-xs text-muted/80">
                {routine.description}
              </span>
            )}
          </Link>
          <div className="flex shrink-0 items-center">
            {!isArchived && (
              <button
                type="button"
                aria-label={`Duplicate ${routine.name}`}
                onClick={() =>
                  void duplicateRoutine(routine.id).catch((caught: unknown) =>
                    setError(caught instanceof Error ? caught.message : 'Could not duplicate'),
                  )
                }
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-content"
              >
                <Copy size={16} />
              </button>
            )}
            <button
              type="button"
              aria-label={isArchived ? `Unarchive ${routine.name}` : `Archive ${routine.name}`}
              onClick={() => void setRoutineArchived(routine.id, !isArchived)}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-content"
            >
              {isArchived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
            </button>
            <button
              type="button"
              aria-label={`Delete ${routine.name}`}
              onClick={() => setPendingDelete(routine)}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-danger"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <div>
      <PageHeader
        title="Routines"
        actions={
          <>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              aria-label="Import routines"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-content"
            >
              <Upload size={17} />
            </button>
            <Button size="sm" variant="primary" onClick={() => navigate('/routines/new')}>
              <Plus size={16} /> New
            </Button>
          </>
        }
      />

      <div className="space-y-4 px-4 py-4">
        <Link
          to="/exercises"
          className="flex items-center justify-between rounded-xl border border-subtle bg-surface px-4 py-3 text-sm text-content hover:bg-raised"
        >
          <span className="flex items-center gap-2">
            <Dumbbell size={16} className="text-accent" /> Manage exercises
          </span>
          <span className="text-xs text-muted">{(exercises ?? []).length} total</span>
        </Link>

        {error && (
          <p className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        {active.length === 0 ? (
          <EmptyState
            icon={<Dumbbell size={28} />}
            title="No active routines"
            description="Create a routine to organize exercises, sets and rest times."
            action={
              <Button variant="primary" onClick={() => navigate('/routines/new')}>
                Create routine
              </Button>
            }
          />
        ) : (
          <ul className="space-y-2">{active.map((routine) => renderCard(routine, false))}</ul>
        )}

        {archived.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">Archived</h2>
            <ul className="space-y-2 opacity-80">
              {archived.map((routine) => renderCard(routine, true))}
            </ul>
          </section>
        )}
      </div>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete routine?"
        description={
          pendingDelete
            ? `"${pendingDelete.name}" will be removed permanently. Completed workouts recorded with this routine are kept.`
            : ''
        }
        confirmLabel="Delete routine"
        danger
        onConfirm={async () => {
          if (pendingDelete) {
            await deleteRoutine(pendingDelete.id)
            setPendingDelete(null)
          }
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
