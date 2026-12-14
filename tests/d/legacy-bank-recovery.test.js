import { afterEach, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { usePracticeStore } from '../../src/stores/practice.js'
import { createImportPreview } from '../../src/services/importService.js'
import { createEmptyDatabase } from '../../src/domain/constants.js'

afterEach(() => localStorage.clear())

it('previews catalog additions and restores a usable training bank', async () => {
  localStorage.clear()
  setActivePinia(createPinia())
  const store = useWorkspaceStore()
  expect(store.initialize('personal').ok).toBe(true)
  const old = {
    ...createEmptyDatabase(),
    settings: { initialized: true, mode: 'personal' },
  }
  const file = new File([JSON.stringify(old)], 'old.json')
  const preview = await createImportPreview(file, store.db)
  expect(preview.ok).toBe(true)
  expect(preview.value.warnings.join()).toContain('补充')
  expect((await store.replaceFromImport(preview.value.previewId)).ok).toBe(true)
  const practice = usePracticeStore()
  expect((await practice.loadExercises()).ok).toBe(true)
  expect(
    practice.startAttempt({ exerciseId: practice.exercises[0].id }).ok,
  ).toBe(true)
  practice.setCode('return 0')
  practice.revealReference()
  practice.setRating('partial')
  expect((await practice.submitStatus()).ok).toBe(true)
  const reloaded = useWorkspaceStore(createPinia())
  expect(reloaded.initialize().ok).toBe(true)
  expect(reloaded.db.practiceLogs).toHaveLength(1)
})
