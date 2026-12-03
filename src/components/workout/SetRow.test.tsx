import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { WorkoutExercise, WorkoutSet } from '@/types'
import { SetRow } from './SetRow'

const exercise: WorkoutExercise = {
  id: 'we-1',
  sessionId: 'session-1',
  exerciseId: 'exercise-1',
  exerciseName: 'Bench press',
  muscleGroupSnapshot: 'Chest',
  exerciseTypeSnapshot: 'weight-reps',
  position: 0,
  notes: '',
  restSeconds: 120,
  skipped: false,
}

const set: WorkoutSet = {
  id: 'set-1',
  workoutExerciseId: 'we-1',
  setNumber: 1,
  targetWeight: 60,
  targetReps: 8,
  targetDuration: null,
  actualWeight: 60,
  actualReps: 8,
  actualDuration: null,
  completed: false,
  completedAt: null,
}

describe('SetRow', () => {
  it('toggles completion with one tap', async () => {
    const onToggle = vi.fn()
    render(
      <SetRow
        exercise={exercise}
        set={set}
        unit="kg"
        onToggle={onToggle}
        onChangeWeight={vi.fn()}
        onChangeReps={vi.fn()}
      />,
    )

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Complete set 1' }))
    expect(onToggle).toHaveBeenCalledWith(true)
  })

  it('shows completed sets as pressed', () => {
    render(
      <SetRow
        exercise={exercise}
        set={{ ...set, completed: true }}
        unit="kg"
        onToggle={vi.fn()}
      />,
    )
    const button = screen.getByRole('button', { name: 'Undo set 1' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
  })

  it('converts entered weights to kilograms', () => {
    const onChangeWeight = vi.fn()
    render(
      <SetRow
        exercise={exercise}
        set={set}
        unit="kg"
        onToggle={vi.fn()}
        onChangeWeight={onChangeWeight}
      />,
    )
    fireEvent.change(screen.getByLabelText('Set 1 weight'), { target: { value: '70,5' } })
    expect(onChangeWeight).toHaveBeenCalledWith(70.5)
  })

  it('converts entered pounds to stored kilograms', () => {
    const onChangeWeight = vi.fn()
    render(
      <SetRow
        exercise={exercise}
        set={{ ...set, actualWeight: 45.359237 }}
        unit="lb"
        onToggle={vi.fn()}
        onChangeWeight={onChangeWeight}
      />,
    )
    expect(screen.getByLabelText('Set 1 weight')).toHaveValue('100')
    fireEvent.change(screen.getByLabelText('Set 1 weight'), { target: { value: '110' } })
    expect(onChangeWeight).toHaveBeenCalledWith(49.9)
  })

  it('uses a duration field for timed exercises', () => {
    render(
      <SetRow
        exercise={{ ...exercise, exerciseTypeSnapshot: 'duration' }}
        set={{ ...set, actualWeight: null, actualReps: null, actualDuration: 45 }}
        unit="kg"
        onToggle={vi.fn()}
        onChangeDuration={vi.fn()}
      />,
    )
    expect(screen.getByLabelText('Set 1 duration in seconds')).toHaveValue('45')
    expect(screen.queryByLabelText('Set 1 weight')).toBeNull()
  })
})
