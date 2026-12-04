import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import QuestionAiAssistant from '../../src/components/ai/QuestionAiAssistant.vue'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { usePracticeStore } from '../../src/stores/practice.js'
import { useReviewStore } from '../../src/stores/review.js'
import { useNotebookStore } from '../../src/stores/notebook.js'
import { validateDatabase } from '../../src/domain/validation.js'
import fixture from '../../team/07_冻结接口与联调/fixture.schema4.json'
import { createImportPreview } from '../../src/services/importService.js'
import { STORAGE_KEY } from '../../src/domain/constants.js'

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-02T04:00:00.000Z'))
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  localStorage.clear()
})

describe('leader review of real combined modules', () => {
  it('returns focus to the floating AI button after closing its panel', async () => {
    const pinia = createPinia()
    useWorkspaceStore(pinia).initialize('demo')
    const originalShow = Object.getOwnPropertyDescriptor(
      HTMLDialogElement.prototype,
      'showModal',
    )
    const originalClose = Object.getOwnPropertyDescriptor(
      HTMLDialogElement.prototype,
      'close',
    )
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function () {
        this.open = true
      },
    })
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value: function () {
        this.open = false
      },
    })
    const wrapper = mount(QuestionAiAssistant, {
      props: { questionId: 'q-binary-01' },
      attachTo: document.body,
      global: { plugins: [pinia] },
    })
    try {
      const trigger = wrapper.get('button[aria-label="AI 助手"]')
      trigger.element.focus()
      await trigger.trigger('click')
      await flushPromises()
      const close = wrapper.get('dialog header button')
      close.element.focus()
      await close.trigger('click')
      await flushPromises()
      expect(document.activeElement).toBe(
        wrapper.get('button[aria-label="AI 助手"]').element,
      )
    } finally {
      wrapper.unmount()
      for (const [key, descriptor] of [
        ['showModal', originalShow],
        ['close', originalClose],
      ]) {
        if (descriptor)
          Object.defineProperty(HTMLDialogElement.prototype, key, descriptor)
        else delete HTMLDialogElement.prototype[key]
      }
    }
  })

  it('preserves trailing newlines and indentation through notebook, review and practice saves', async () => {
    const workspace = useWorkspaceStore()
    workspace.initialize('demo')
    const notebook = useNotebookStore()
    const keys = [
      'title',
      'chapterId',
      'tagIds',
      'language',
      'difficulty',
      'rawStatement',
      'description',
      'sampleInput',
      'sampleOutput',
      'images',
      'mergedImage',
      'wrongCode',
      'referenceCode',
      'note',
    ]
    const input = Object.fromEntries(
      keys.map((key) => [
        key,
        JSON.parse(JSON.stringify(workspace.db.questions[0][key])),
      ]),
    )
    input.title = '保留代码原文'
    input.wrongCode = '  return -1;\n'
    input.note = '  手写笔记\n'
    expect(
      (await notebook.createQuestion(input, 'whitespace-question')).ok,
    ).toBe(true)
    const review = useReviewStore()
    expect(
      review.startSession({ mode: 'single', questionId: 'q-binary-01' }).ok,
    ).toBe(true)
    review.setAnswerCode('  return -1;\n')
    review.reveal()
    review.selectRating('uncertain')
    expect((await review.submitStatus()).ok).toBe(true)
    const practice = usePracticeStore()
    await practice.loadExercises()
    practice.startAttempt({ exerciseId: practice.exercises[0].id })
    practice.setCode('  return 0;\n')
    practice.revealReference()
    practice.setRating('partial')
    expect((await practice.submitStatus()).ok).toBe(true)
    expect(workspace.db.reviewLogs.at(-1).answerCode).toBe('  return -1;\n')
    expect(workspace.db.practiceLogs.at(-1).submittedCode).toBe('  return 0;\n')
    expect(workspace.db.questions.at(-1).wrongCode).toBe(input.wrongCode)
  })

  it('reports malformed directory entries as a Result instead of throwing during startup', () => {
    const damaged = structuredClone(fixture)
    damaged.chapters[0] = null
    localStorage.setItem(STORAGE_KEY, JSON.stringify(damaged))
    const workspace = useWorkspaceStore()
    let result
    expect(() => {
      result = workspace.initialize()
    }).not.toThrow()
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'CORRUPTED_DATA' },
    })
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(damaged))
  })

  it('restores a validated backup after a damaged local snapshot without clearing first', async () => {
    const damaged = '{broken snapshot'
    localStorage.setItem(STORAGE_KEY, damaged)
    const workspace = useWorkspaceStore()
    expect(workspace.initialize()).toMatchObject({
      ok: false,
      error: { code: 'CORRUPTED_DATA' },
    })
    expect(localStorage.getItem(STORAGE_KEY)).toBe(damaged)
    const preview = await createImportPreview(
      new File([JSON.stringify(fixture)], 'valid.json', {
        type: 'application/json',
      }),
      workspace.db,
    )
    expect(preview.ok).toBe(true)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(damaged)
    const result = await workspace.replaceFromImport(preview.value.previewId)
    expect(result.ok).toBe(true)
    expect(workspace.initializationError).toBe(null)
    expect(workspace.db.questions).toEqual(fixture.questions)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY))).toEqual(workspace.db)
  })

  it('accepts a valid PNG screenshot through the shared database validator', () => {
    const database = structuredClone(fixture)
    database.questions[0].images = [
      {
        id: 'png-test',
        dataUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7X8AAAAASUVORK5CYII=',
        width: 1,
        height: 1,
        order: 0,
      },
    ]
    expect(validateDatabase(database).ok).toBe(true)
  })

  it('makes the shipped local practice bank usable after choosing personal mode', async () => {
    const workspace = useWorkspaceStore()
    expect(workspace.initialize('personal').ok).toBe(true)
    expect(workspace.db.questions).toEqual([])
    expect(workspace.db.reviewLogs).toEqual([])
    expect(workspace.db.practiceLogs).toEqual([])
    const practice = usePracticeStore()
    expect((await practice.loadExercises()).ok).toBe(true)
    expect(practice.exercises.length).toBeGreaterThanOrEqual(12)
    expect(
      practice.startAttempt({ exerciseId: practice.exercises[0].id }).ok,
    ).toBe(true)
  })

  it('rejects a changed session when an already persisted attempt is resubmitted', async () => {
    const workspace = useWorkspaceStore()
    workspace.initialize('demo')
    const practice = usePracticeStore()
    await practice.loadExercises()
    practice.startAttempt({ exerciseId: practice.exercises[0].id })
    practice.setCode('return 0;')
    practice.revealReference()
    practice.setRating('understood')
    expect((await practice.submitStatus()).ok).toBe(true)
    const log = workspace.db.practiceLogs.at(-1)
    const before = JSON.stringify(workspace.db)
    const result = await workspace.execute(
      'practice.submit',
      {
        commandId: 'different-command',
        attemptId: log.attemptId,
        sessionId: 'different-session',
        exerciseSnapshot: JSON.parse(JSON.stringify(log.exerciseSnapshot)),
        sourceQuestionId: log.sourceQuestionId,
        submittedCode: log.submittedCode,
        selfRating: log.selfRating,
      },
      { expectedRevision: workspace.revision },
    )
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_SUBMISSION' },
    })
    expect(JSON.stringify(workspace.db)).toBe(before)
  })
})
