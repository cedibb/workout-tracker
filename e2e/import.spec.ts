import { expect, test } from '@playwright/test'

const importedFile = {
  app: 'workout-tracker',
  schemaVersion: 1,
  exportedAt: '2026-01-05T10:00:00.000Z',
  data: {
    exercises: [
      {
        id: 'x-1',
        name: 'Sample press',
        primaryMuscleGroup: 'Chest',
        secondaryMuscleGroups: [],
        exerciseType: 'weight-reps',
        defaultRestSeconds: 90,
        notes: '',
        createdAt: 1767607200000,
        updatedAt: 1767607200000,
        archived: false,
      },
      {
        id: 'x-2',
        name: 'Sample row',
        primaryMuscleGroup: 'Back',
        secondaryMuscleGroups: [],
        exerciseType: 'weight-reps',
        defaultRestSeconds: 90,
        notes: '',
        createdAt: 1767607200000,
        updatedAt: 1767607200000,
        archived: false,
      },
    ],
    routines: [
      {
        id: 'r-1',
        name: 'Sample routine',
        description: 'From file',
        createdAt: 1767607200000,
        updatedAt: 1767607200000,
        archived: false,
      },
    ],
    routineExercises: [
      {
        id: 're-1',
        routineId: 'r-1',
        exerciseId: 'x-1',
        position: 0,
        restSeconds: 120,
        notes: '',
        setTargets: [
          { reps: 8, weight: 60, duration: null },
          { reps: 8, weight: 60, duration: null },
        ],
      },
      {
        id: 're-2',
        routineId: 'r-1',
        exerciseId: 'x-2',
        position: 1,
        restSeconds: 90,
        notes: '',
        setTargets: [{ reps: 10, weight: 50, duration: null }],
      },
    ],
    workoutSessions: [],
    workoutExercises: [],
    workoutSets: [],
    settings: [],
  },
}

const payload = {
  name: 'routines.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(importedFile)),
}

test('imports routines from a JSON file without replacing local data', async ({ page }) => {
  // Create a local routine first so we can prove it survives.
  await page.goto('/#/routines/new')
  await page.getByLabel('Routine name').fill('Local routine')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'New exercise' }).click()
  await dialog.getByLabel('Name').fill('Local press')
  await dialog.getByRole('button', { name: 'Create & add' }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/#\/routines$/)
  await expect(page.getByText('Local routine')).toBeVisible()

  await page.getByRole('button', { name: 'Import routines' }).click()
  const importDialog = page.getByRole('dialog', { name: 'Import routines' })
  await expect(importDialog).toBeVisible()
  await importDialog.getByLabel('Choose import file').setInputFiles(payload)
  await expect(importDialog.getByText('Sample routine')).toBeVisible()
  await expect(importDialog.getByText('2 new exercises')).toBeVisible()

  await importDialog.getByRole('button', { name: 'Import', exact: true }).click()
  await expect(importDialog.getByText('Import complete')).toBeVisible()
  await expect(importDialog.getByText('1 routine added')).toBeVisible()
  await importDialog.getByRole('button', { name: 'Done' }).click()

  await expect(importDialog).toBeHidden()
  await expect(page.getByText('Sample routine')).toBeVisible()
  await expect(page.getByText('Local routine')).toBeVisible()

  // The imported routine is fully usable.
  await page.goto('/#/workout')
  await page.getByRole('button', { name: 'Start Sample routine' }).click()
  await expect(page).toHaveURL(/#\/workout\/active$/)
  await expect(page.getByRole('textbox', { name: 'Set 1 weight' }).nth(0)).toHaveValue('60')
  await expect(page.getByRole('textbox', { name: 'Set 1 weight' }).nth(1)).toHaveValue('50')
  await page.getByRole('button', { name: 'Back', exact: true }).click()

  // Importing the same file again changes nothing.
  await page.goto('/#/routines')
  await page.getByRole('button', { name: 'Import routines' }).click()
  await importDialog.getByLabel('Choose import file').setInputFiles(payload)
  await expect(importDialog.getByText('Everything in this file already exists')).toBeVisible()
  await expect(importDialog.getByRole('button', { name: 'Nothing new' })).toBeDisabled()
})

test('rejects an invalid import file', async ({ page }) => {
  await page.goto('/#/routines')
  await page.getByRole('button', { name: 'Import routines' }).click()
  const importDialog = page.getByRole('dialog', { name: 'Import routines' })
  await importDialog.getByLabel('Choose import file').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{ not json'),
  })
  await expect(importDialog.getByText(/not valid JSON/i)).toBeVisible()
  await expect(importDialog.getByRole('button', { name: 'Import', exact: true })).toHaveCount(0)
})
