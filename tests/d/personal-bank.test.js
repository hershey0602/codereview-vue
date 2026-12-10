import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { usePracticeStore } from '../../src/stores/practice.js'
import { useNotebookStore } from '../../src/stores/notebook.js'
import { STORAGE_KEY } from '../../src/domain/constants.js'

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('initializes a personal space once with usable protected exercises and persists a practice record', async () => {
  const workspace = useWorkspaceStore()
  const result = workspace.initialize('personal')
  expect(result.ok).toBe(true)
  expect(workspace.db.questions).toEqual([])
  expect(workspace.db.reviewLogs).toEqual([])
  expect(workspace.db.practiceLogs).toEqual([])
  expect(workspace.db.exercises).toHaveLength(12)
  const notebook = useNotebookStore()
  const denied = await notebook.deleteDirectory(
    { kind: 'chapter', id: 'ch-search' },
    'protected-chapter',
  )
  expect(denied).toMatchObject({
    ok: false,
    error: { code: 'REFERENCE_IN_USE' },
  })
  const practice = usePracticeStore()
  expect((await practice.loadExercises()).ok).toBe(true)
  expect(
    practice.startAttempt({ exerciseId: practice.exercises[0].id }).ok,
  ).toBe(true)
  practice.setCode('return 0;')
  practice.revealReference()
  practice.setRating('partial')
  expect((await practice.submitStatus()).ok).toBe(true)
  const before = localStorage.getItem(STORAGE_KEY)
  const reloaded = useWorkspaceStore(createPinia())
  expect(reloaded.initialize().ok).toBe(true)
  expect(reloaded.db.practiceLogs).toHaveLength(1)
  expect(reloaded.initialize('personal').ok).toBe(false)
  expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
})

it('keeps an uninitialized space unchanged when initial storage fails', () => {
  const workspace = useWorkspaceStore()
  workspace.initialize()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  expect(workspace.initialize('personal')).toMatchObject({
    ok: false,
    error: { code: 'STORAGE_FULL' },
  })
  expect(workspace.db.settings.initialized).toBe(false)
  expect(workspace.db.exercises).toEqual([])
  expect(localStorage.getItem(STORAGE_KEY)).toBe(null)
})
