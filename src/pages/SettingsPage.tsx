import { useRef, useState } from 'react'
import { AlertTriangle, Database, Download, HardDrive, Trash2, Upload } from 'lucide-react'

import { PageHeader } from '@/components/layout/PageHeader'
import { ImportDialog } from '@/components/data/ImportDialog'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { NumberField } from '@/components/ui/NumberField'
import { SelectField } from '@/components/ui/SelectField'
import { Toggle } from '@/components/ui/Toggle'
import { useSettings } from '@/hooks/settingsContext'
import { usePersistentStorage } from '@/hooks/usePersistentStorage'
import { APP_VERSION } from '@/lib/constants'
import { toDayKey } from '@/lib/date'
import { BROWSER_LABELS, type BrowserKind } from '@/lib/browser'
import { formatBytes } from '@/lib/storage'
import {
  BackupValidationError,
  clearAllData,
  exportBackup,
  importBackup,
  readBackupFile,
  type BackupFile,
} from '@/services/backup'
import type { ThemePreference, WeightUnit } from '@/types'

const DENIED_GUIDANCE: Record<BrowserKind, { summary: string; advice: string }> = {
  brave: {
    summary:
      'Brave refuses persistent storage for privacy, so no prompt ever appears — this is not something a click can fix.',
    advice:
      'Your workouts are still saved on this device, but Brave may clear them. Turn off "Forget me when I close this site" for this app, disable clearing site data on exit, and export backups regularly.',
  },
  firefox: {
    summary: 'Firefox declined the request.',
    advice:
      'Allow persistent storage when Firefox shows the permission prompt, or review Site Permissions for this page.',
  },
  safari: {
    summary: 'Safari refused persistent storage.',
    advice:
      'Safari decides without a prompt; on iOS the API is unavailable. Keep exporting backups to protect your data.',
  },
  chromium: {
    summary: 'The browser declined without showing a prompt.',
    advice:
      'Chromium decides silently: it grants when the app is installed, the page is bookmarked, notifications are allowed, or you have used it enough. Try installing the app or bookmarking this page, then request again.',
  },
  other: {
    summary: 'The browser declined the request without a prompt.',
    advice: 'Check the site settings for storage permissions, and keep exporting backups.',
  },
}

const STORAGE_LABELS: Record<ReturnType<typeof usePersistentStorage>['status'], string> = {
  checking: 'Checking…',
  persisted: 'Granted',
  'best-effort': 'Best effort',
  unsupported: 'Unavailable',
}

const STORAGE_DESCRIPTIONS: Record<ReturnType<typeof usePersistentStorage>['status'], string> = {
  checking: 'Checking how this browser treats local data.',
  persisted:
    'Granted — the browser will not clear this data automatically when storage runs low.',
  'best-effort':
    'Not granted yet. Data is saved normally, but the browser may evict it when storage runs low.',
  unsupported:
    'This browser has no persistent-storage API. Export backups regularly.',
}

export function SettingsPage() {
  const { settings, update } = useSettings()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [pendingImport, setPendingImport] = useState<BackupFile | null>(null)
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const storage = usePersistentStorage()

  const handleExport = async () => {
    setStatus(null)
    setImportError(null)
    try {
      const backup = await exportBackup()
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `workout-tracker-backup-${toDayKey(Date.now())}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setStatus('Backup downloaded.')
    } catch (caught) {
      setImportError(caught instanceof Error ? caught.message : 'Could not export data')
    }
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setStatus(null)
    setImportError(null)
    try {
      setPendingImport(await readBackupFile(file))
    } catch (caught) {
      setImportError(
        caught instanceof BackupValidationError || caught instanceof Error
          ? caught.message
          : 'This file is not a valid backup',
      )
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div>
      <PageHeader title="Settings" />

      <div className="space-y-4 px-4 py-4 pb-10">
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            Appearance
          </h2>
          <Card className="space-y-2 p-4">
            <SelectField
              label="Theme"
              value={settings.theme}
              onChange={(value) => void update({ theme: value as ThemePreference })}
              options={[
                { value: 'system', label: 'System' },
                { value: 'dark', label: 'Dark' },
                { value: 'light', label: 'Light' },
              ]}
            />
          </Card>
        </section>

        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            Units and defaults
          </h2>
          <Card className="space-y-3 p-4">
            <SelectField
              label="Weight unit"
              value={settings.weightUnit}
              onChange={(value) => void update({ weightUnit: value as WeightUnit })}
              options={[
                { value: 'kg', label: 'Kilograms (kg)' },
                { value: 'lb', label: 'Pounds (lb)' },
              ]}
              hint="Weights are stored in kilograms. Changing the unit only changes how they are displayed."
            />
            <NumberField
              label="Default rest"
              value={settings.defaultRestSeconds}
              onChange={(value) => void update({ defaultRestSeconds: value ?? 0 })}
              unit="sec"
              inputMode="numeric"
              min={0}
              max={1800}
            />
          </Card>
        </section>

        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            Rest timer and device
          </h2>
          <Card className="divide-y divide-subtle px-4 py-1">
            <Toggle
              checked={settings.timerSoundEnabled}
              onChange={(value) => void update({ timerSoundEnabled: value })}
              label="Timer sound"
              description="Play a short alert when rest ends, where the browser allows it."
            />
            <Toggle
              checked={settings.vibrationEnabled}
              onChange={(value) => void update({ vibrationEnabled: value })}
              label="Vibration"
              description="Vibrate when rest ends. Android browsers only."
            />
            <Toggle
              checked={settings.screenWakeLockEnabled}
              onChange={(value) => void update({ screenWakeLockEnabled: value })}
              label="Keep screen awake"
              description="Request a screen wake lock during active workouts."
            />
          </Card>
        </section>

        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            Backup and data
          </h2>
          <Card className="space-y-3 p-4">
            <p className="text-sm text-muted">
              All data lives in this browser. Export a backup regularly, especially before clearing
              browser data, changing phones or reinstalling the app.
            </p>

            <div className="flex flex-col gap-2">
              <Button block onClick={() => void handleExport()}>
                <Download size={16} /> Export backup
              </Button>
              <Button block onClick={() => setImportOpen(true)}>
                <Upload size={16} /> Import routines
              </Button>
              <p className="px-1 text-xs text-muted">
                Import adds routines from a file and keeps what you already have. Restore below
                replaces everything instead.
              </p>
              <Button block onClick={() => fileInputRef.current?.click()}>
                <Upload size={16} /> Restore backup (replaces data)
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                aria-label="Choose backup file"
                onChange={(event) => void handleFile(event.target.files?.[0])}
              />
              <Button
                block
                variant="ghost"
                className="text-danger"
                onClick={() => setConfirmDeleteAll(true)}
              >
                <Trash2 size={16} /> Delete all data
              </Button>
            </div>

            <div className="rounded-xl border border-subtle bg-raised px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm text-content">
                  <HardDrive size={15} className="text-accent" />
                  Persistent storage
                </span>
                <span
                  className={
                    storage.status === 'persisted'
                      ? 'rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent'
                      : 'rounded-full bg-subtle px-2 py-0.5 text-[10px] font-medium text-muted'
                  }
                >
                  {STORAGE_LABELS[storage.status]}
                </span>
              </div>

              <p className="mt-1.5 text-xs text-muted">
                {storage.status === 'best-effort' || storage.status === 'unsupported'
                  ? STORAGE_DESCRIPTIONS[storage.status].replace(
                      'This browser',
                      BROWSER_LABELS[storage.browser],
                    )
                  : STORAGE_DESCRIPTIONS[storage.status]}
              </p>

              {storage.quota > 0 && (
                <p className="mt-1 text-xs text-muted">
                  Using {formatBytes(storage.usage)} of {formatBytes(storage.quota)} available.
                </p>
              )}

              {storage.lastResult === 'granted' && (
                <p className="mt-1.5 text-xs text-accent" role="status">
                  Granted. The browser will keep this data unless you clear it yourself.
                </p>
              )}
              {storage.browser === 'brave' && storage.status !== 'persisted' && (
                <div className="mt-1.5 space-y-1 text-xs text-warning">
                  <p>{DENIED_GUIDANCE.brave.summary}</p>
                  <p className="text-muted">{DENIED_GUIDANCE.brave.advice}</p>
                </div>
              )}
              {storage.lastResult === 'denied' && storage.browser !== 'brave' && (
                <div className="mt-1.5 space-y-1 text-xs text-warning" role="status">
                  <p>{DENIED_GUIDANCE[storage.browser].summary}</p>
                  <p className="text-muted">{DENIED_GUIDANCE[storage.browser].advice}</p>
                </div>
              )}
              {storage.lastResult === 'unsupported' && (
                <p className="mt-1.5 text-xs text-warning" role="status">
                  This browser does not support persistent storage. Export backups regularly.
                </p>
              )}

              {storage.status !== 'unsupported' &&
                storage.status !== 'persisted' &&
                storage.browser !== 'brave' && (
                <Button
                  size="sm"
                  className="mt-2"
                  disabled={storage.requesting || storage.status === 'checking'}
                  onClick={() => void storage.request()}
                >
                  {storage.requesting ? 'Requesting…' : 'Request persistent storage'}
                </Button>
              )}
              {storage.status === 'persisted' && (
                <p className="mt-1.5 text-xs text-muted">
                  Nothing to do — this device already keeps the data.
                </p>
              )}
            </div>

            {status && <p className="text-sm text-accent">{status}</p>}
            {importError && <p className="text-sm text-danger">{importError}</p>}
          </Card>

          <p className="flex items-start gap-2 px-1 text-xs text-muted">
            <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warning" />
            Clearing browser data or losing this device without a backup means your workout history
            cannot be recovered.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            About
          </h2>
          <Card className="space-y-2 p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-content">
                <Database size={15} className="text-accent" /> Workout Tracker
              </span>
              <span className="text-muted">v{APP_VERSION}</span>
            </div>
            <p className="text-xs text-muted">
              Works offline after the first load. On Android, use the browser menu and choose
              &quot;Install app&quot; (or &quot;Add to Home screen&quot;) to run it in standalone
              mode.
            </p>
            <p className="text-xs text-muted">
              Known limitations: background audio and vibration may not fire while the phone is
              locked or the app is suspended; wake locks and vibration are unsupported on some
              browsers (notably iOS).
            </p>
          </Card>
        </section>
      </div>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />

      <ConfirmDialog
        open={pendingImport !== null}
        title="Replace all local data?"
        description={
          pendingImport
            ? `This backup contains ${pendingImport.data.exercises.length} exercises, ${pendingImport.data.routines.length} routines and ${pendingImport.data.workoutSessions.length} workouts. Restoring it replaces everything currently stored on this device.`
            : ''
        }
        confirmLabel="Replace and restore"
        danger
        onConfirm={async () => {
          if (!pendingImport) return
          try {
            await importBackup(pendingImport)
            setStatus('Backup restored successfully.')
            setPendingImport(null)
          } catch (caught) {
            setImportError(caught instanceof Error ? caught.message : 'Restore failed')
            setPendingImport(null)
          }
        }}
        onCancel={() => setPendingImport(null)}
      />

      <ConfirmDialog
        open={confirmDeleteAll}
        title="Delete all data?"
        description="Every exercise, routine, workout and setting will be permanently erased from this device. Export a backup first if you might need this data."
        confirmLabel="Delete everything"
        danger
        onConfirm={async () => {
          await clearAllData()
          setConfirmDeleteAll(false)
          setStatus('All data deleted.')
        }}
        onCancel={() => setConfirmDeleteAll(false)}
      />
    </div>
  )
}
