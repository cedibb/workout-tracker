import { AlertTriangle, FileJson, Upload } from 'lucide-react'
import { useRef, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { readBackupFile } from '@/services/backup'
import {
  buildImportPreview,
  importLibrary,
  type ImportPreview,
  type ImportResult,
} from '@/services/importLibrary'

export interface ImportDialogProps {
  open: boolean
  onClose: () => void
  onImported?: (result: ImportResult) => void
}

export function ImportDialog({ open, onClose, onImported }: ImportDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reset = () => {
    setPreview(null)
    setResult(null)
    setFileName('')
    setError(null)
    setBusy(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  const close = () => {
    reset()
    onClose()
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setResult(null)
    setBusy(true)
    try {
      const backup = await readBackupFile(file)
      setFileName(file.name)
      setPreview(await buildImportPreview(backup))
    } catch (caught) {
      setPreview(null)
      setError(caught instanceof Error ? caught.message : 'This file could not be read')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleImport = async () => {
    if (!preview) return
    setBusy(true)
    setError(null)
    try {
      const imported = await importLibrary(preview)
      setResult(imported)
      setPreview(null)
      onImported?.(imported)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Import failed')
    } finally {
      setBusy(false)
    }
  }

  const nothingToAdd =
    preview !== null &&
    preview.exercisesToAdd.length === 0 &&
    preview.routinesToAdd.length === 0

  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : close}
      title="Import routines"
      footer={
        result ? (
          <Button block variant="primary" onClick={close}>
            Done
          </Button>
        ) : preview ? (
          <div className="flex gap-2">
            <Button block onClick={reset} disabled={busy}>
              Choose another
            </Button>
            <Button
              block
              variant="primary"
              onClick={() => void handleImport()}
              disabled={busy || nothingToAdd}
            >
              {busy ? 'Importing…' : nothingToAdd ? 'Nothing new' : 'Import'}
            </Button>
          </div>
        ) : undefined
      }
    >
      {result ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-content">Import complete</p>
          <ul className="space-y-1 text-sm text-muted">
            <li>
              {result.addedRoutines} routine{result.addedRoutines === 1 ? '' : 's'} added
              {result.skippedRoutines > 0
                ? `, ${result.skippedRoutines} already existed`
                : ''}
              .
            </li>
            <li>
              {result.addedExercises} exercise{result.addedExercises === 1 ? '' : 's'} added
              {result.skippedExercises > 0
                ? `, ${result.skippedExercises} already existed`
                : ''}
              .
            </li>
          </ul>
          <p className="text-xs text-muted">Your existing routines and history were not changed.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Adds routines and exercises from a JSON file exported by Workout Tracker. Existing items
            are kept — nothing is deleted or overwritten.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Choose import file"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <Button block onClick={() => inputRef.current?.click()} disabled={busy}>
            <FileJson size={16} /> {busy ? 'Reading…' : 'Choose JSON file'}
          </Button>

          {fileName && <p className="truncate text-xs text-muted">{fileName}</p>}

          {error && (
            <p className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}

          {preview && (
            <div className="space-y-2 rounded-xl border border-subtle bg-raised px-3 py-2.5">
              <div>
                <p className="text-xs tracking-wide text-muted uppercase">
                  Routines to add ({preview.routinesToAdd.length})
                </p>
                {preview.routinesToAdd.length > 0 ? (
                  <ul className="mt-1 space-y-0.5 text-sm text-content">
                    {preview.routinesToAdd.map((name) => (
                      <li key={name} className="truncate">
                        {name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm text-muted">None</p>
                )}
              </div>

              <p className="text-sm text-content">
                {preview.exercisesToAdd.length} new exercise
                {preview.exercisesToAdd.length === 1 ? '' : 's'}
              </p>

              {preview.routinesSkipped.length > 0 && (
                <p className="text-xs text-muted">
                  Already present, kept as is: {preview.routinesSkipped.join(', ')}
                </p>
              )}
              {preview.exercisesSkipped.length > 0 && (
                <p className="text-xs text-muted">
                  {preview.exercisesSkipped.length} exercise
                  {preview.exercisesSkipped.length === 1 ? ' name already' : ' names already'}{' '}
                  exist{preview.exercisesSkipped.length === 1 ? 's' : ''}.
                </p>
              )}
              {preview.ignoredSessions > 0 && (
                <p className="flex items-start gap-1.5 text-xs text-warning">
                  <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                  {preview.ignoredSessions} recorded workout
                  {preview.ignoredSessions === 1 ? '' : 's'} in this file will be ignored — only
                  routines and exercises are imported.
                </p>
              )}
            </div>
          )}

          {preview && nothingToAdd && (
            <p className="text-xs text-muted">
              Everything in this file already exists on this device.
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}

export function ImportButton({
  onImported,
  variant = 'secondary',
}: {
  onImported?: (result: ImportResult) => void
  variant?: 'primary' | 'secondary'
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="sm" variant={variant} onClick={() => setOpen(true)}>
        <Upload size={14} /> Import
      </Button>
      <ImportDialog open={open} onClose={() => setOpen(false)} onImported={onImported} />
    </>
  )
}
