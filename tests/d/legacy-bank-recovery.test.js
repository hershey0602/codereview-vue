import { afterEach, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { usePracticeStore } from '../../src/stores/practice.js'
import { createImportPreview } from '../../src/services/importService.js'
import { createEmptyDatabase } from '../../src/domain/constants.js'
import fixture from '../../team/07_冻结接口与联调/fixture.schema4.json'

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

it('preserves questions and logs when directory IDs or names conflict', async () => {
  localStorage.clear()
  setActivePinia(createPinia())
  const store = useWorkspaceStore()
  expect(store.initialize('personal').ok).toBe(true)
  const old = structuredClone(fixture)
  old.courses[0].id = 'course-ds'
  old.courses[0].name = '其他课程'
  for (const chapter of old.chapters) chapter.courseId = 'course-ds'
  old.tags[0].name = '旧标签'
  const before = structuredClone({
    questions: old.questions,
    reviewLogs: old.reviewLogs,
    practiceLogs: old.practiceLogs,
  })
  const preview = await createImportPreview(
    new File([JSON.stringify(old)], 'conflict.json'),
    store.db,
  )
  expect(preview.ok).toBe(true)
  expect((await store.replaceFromImport(preview.value.previewId)).ok).toBe(true)
  expect(store.db.questions).toEqual(before.questions)
  expect(store.db.reviewLogs).toEqual(before.reviewLogs)
  expect(store.db.practiceLogs).toEqual(before.practiceLogs)
  const practice = usePracticeStore()
  expect((await practice.loadExercises()).ok).toBe(true)
  const remapped = practice.exercises.find(
    (item) => item.title === '统计有序数组中目标值出现次数',
  )
  expect(remapped).toBeTruthy()
  expect(practice.startAttempt({ exerciseId: remapped.id }).ok).toBe(true)
  practice.setCode('return 0')
  practice.revealReference()
  practice.setRating('partial')
  expect((await practice.submitStatus()).ok).toBe(true)
  const reloaded = useWorkspaceStore(createPinia())
  expect(reloaded.initialize().ok).toBe(true)
  expect(reloaded.db.questions).toEqual(before.questions)
})
