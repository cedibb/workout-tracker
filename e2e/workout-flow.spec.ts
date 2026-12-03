import { expect, test, type Page } from '@playwright/test'

async function createRoutine(page: Page, name: string, exerciseName: string, weight: string) {
  await page.goto('/#/routines/new')
  await page.getByLabel('Routine name').fill(name)
  await page.getByRole('button', { name: 'Add', exact: true }).click()

  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'New exercise' }).click()
  await dialog.getByLabel('Name').fill(exerciseName)
  await dialog.getByRole('button', { name: 'Create & add' }).click()
  await expect(dialog).toBeHidden()

  await page.getByLabel(`${exerciseName} set 1 target weight`).fill(weight)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/#\/routines$/)
}

test('records a workout end to end and shows it in history and analytics', async ({ page }) => {
  await createRoutine(page, 'Upper body', 'Bench press', '60')

  await page.goto('/#/workout')
  await page.getByRole('button', { name: 'Start Upper body' }).click()
  await expect(page).toHaveURL(/#\/workout\/active$/)
  await expect(page.getByRole('heading', { name: 'Upper body' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Set 1 weight' })).toHaveValue('60')

  await page.getByRole('button', { name: 'Complete set 1' }).click()
  await expect(page.getByRole('button', { name: 'Undo set 1' })).toBeVisible()
  await expect(page.getByText('Bench press · set 1')).toBeVisible()

  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Save workout' }).click()

  await expect(page).toHaveURL(/#\/history\/[0-9a-f-]+$/)
  await expect(page.getByRole('heading', { name: 'Upper body' })).toBeVisible()
  await expect(page.getByText('60 kg × 8').first()).toBeVisible()
  await expect(page.getByText('1/3')).toBeVisible()

  await page.getByRole('link', { name: 'Analytics' }).click()
  await expect(page.getByText('Workouts', { exact: true })).toBeVisible()
  await expect(page.getByText('Sets performed')).toBeVisible()
  await expect(page.getByText('Volume (kg)')).toBeVisible()
})

test('restores an in-progress workout and timer after a reload', async ({ page }) => {
  await createRoutine(page, 'Reload test', 'Squat', '100')

  await page.goto('/#/workout')
  await page.getByRole('button', { name: 'Start Reload test' }).click()
  await page.getByRole('button', { name: 'Complete set 1' }).click()
  await expect(page.getByRole('button', { name: 'Undo set 1' })).toBeVisible()

  await page.reload()

  await expect(page.getByRole('heading', { name: 'Reload test' })).toBeVisible()
  await expect(page.getByText('1/3 sets')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo set 1' })).toBeVisible()
  await expect(page.getByText('Squat · set 1')).toBeVisible()
})

test('switches the display unit without changing stored data', async ({ page }) => {
  await createRoutine(page, 'Unit test', 'Bench press', '60')

  await page.goto('/#/workout')
  await page.getByRole('button', { name: 'Start Unit test' }).click()
  await page.getByRole('button', { name: 'Complete set 1' }).click()
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await page.getByRole('button', { name: 'Save workout' }).click()
  await expect(page).toHaveURL(/#\/history\/[0-9a-f-]+$/)

  await page.goto('/#/settings')
  await page.getByLabel('Weight unit').selectOption('lb')
  await page.goto('/#/history')
  await expect(page.getByText('1,058 lb')).toBeVisible()

  await page.goto('/#/settings')
  await page.getByLabel('Weight unit').selectOption('kg')
  await page.goto('/#/history')
  await expect(page.getByText('480 kg')).toBeVisible()
})
