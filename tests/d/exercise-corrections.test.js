import { afterEach, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import exercises from '../../src/data/exercises/member-d.json'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { usePracticeStore } from '../../src/stores/practice.js'

afterEach(() => localStorage.clear())

it('uses direct bounds for large representable targets and corrects the window example', () => {
  const count = exercises.find((item) => item.id === 'ex-d-count-target')
  const solve = new Function(`${count.referenceCode}; return countTarget`)()
  expect(solve([1e16, 1e16, 1e16 + 2], 1e16)).toBe(2)
  expect(solve([], 5)).toBe(0)
  const window = exercises.find((item) => item.id === 'ex-d-longest-window')
  const longest = new Function(
    `${window.referenceCode}; return longestWithinLimit`,
  )()
  expect(longest([3, 1, 2, 4, 0], 5)).toBe(Number(window.sampleOutput))
  expect(window.sampleOutput).toBe('2')
})

it('shows corrected built-in exercises when an older personal database contains copies', async () => {
  localStorage.clear()
  setActivePinia(createPinia())
  const workspace = useWorkspaceStore()
  expect(workspace.initialize('personal').ok).toBe(true)
  workspace.db.exercises.find(
    (item) => item.id === 'ex-d-longest-window',
  ).sampleOutput = '3'
  const practice = usePracticeStore()
  expect((await practice.loadExercises()).ok).toBe(true)
  expect(
    practice.exercises.find((item) => item.id === 'ex-d-longest-window')
      .sampleOutput,
  ).toBe('2')
})
