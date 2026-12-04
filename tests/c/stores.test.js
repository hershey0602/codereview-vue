import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
vi.mock('../../src/stores/workspace.js', async () => ({
  useWorkspaceStore: (await import('./support.js')).useTestWorkspace,
}))
vi.mock('../../src/domain/dates.js', () => ({
  localDay: () => '2026-12-02',
  addCalendarDays: (day, n) => {
    const [y, m, d] = day.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
  },
}))
vi.mock('../../src/services/exerciseRepository.js', () => ({
  loadLocal: vi.fn(),
}))
vi.mock('../../src/services/aiClient.js', () => ({
  getCapabilities: vi.fn(),
  chat: vi.fn(),
  generate: vi.fn(),
}))
import { useReviewStore } from '../../src/stores/review.js'
import { usePracticeStore } from '../../src/stores/practice.js'
import { useAiStore } from '../../src/stores/ai.js'
import { useTestWorkspace, cloneFixture } from './support.js'
import { loadLocal } from '../../src/services/exerciseRepository.js'
import * as client from '../../src/services/aiClient.js'
beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})
afterEach(() => vi.restoreAllMocks())
const failure = { code: 'STORAGE_FULL', message: 'quota', retryable: true }
function answerReview() {
  const store = useReviewStore()
  expect(store.startSession({ mode: 'due' }).ok).toBe(true)
  expect(store.reveal().ok).toBe(false)
  store.setAnswerCode('return true;')
  store.reveal()
  store.selectRating('mastered')
  return store
}
function answerPractice() {
  const store = usePracticeStore()
  expect(
    store.startAttempt({
      exerciseId: 'ex-binary-first',
      sourceQuestionId: 'q-mastered-01',
    }).ok,
  ).toBe(true)
  expect(store.revealReference().ok).toBe(false)
  store.setCode('return -1;')
  store.revealReference()
  store.setRating('needs_work')
  return store
}
describe('C stores against an injected D transaction port', () => {
  it('awaits save, locks duplicate clicks, advances only once and records actual results', async () => {
    const store = answerReview(),
      workspace = useTestWorkspace()
    const first = store.submitStatus(),
      second = store.submitStatus()
    expect(store.session.pending).toBe(true)
    expect(store.progress.completed).toBe(0)
    expect(store.setAnswerCode('changed').ok).toBe(false)
    expect((await first).ok).toBe(true)
    expect((await second).ok).toBe(true)
    expect(workspace.calls).toHaveLength(1)
    expect(store.progress.completed).toBe(1)
    expect(store.currentQuestion.id).toBe('q-binary-01')
    expect(store.results[0].rating).toBe('mastered')
  })
  it('retains code/rating/session after failed save, reuses the exact command and never changes db', async () => {
    const store = answerReview(),
      workspace = useTestWorkspace()
    workspace.failure = failure
    const before = JSON.stringify(workspace.db),
      sessionId = store.session.id
    expect((await store.submitStatus()).error.code).toBe('STORAGE_FULL')
    expect(store.session).toMatchObject({
      id: sessionId,
      answerCode: 'return true;',
      rating: 'mastered',
      pending: false,
    })
    expect(JSON.stringify(workspace.db)).toBe(before)
    workspace.failure = null
    expect((await store.submitStatus()).ok).toBe(true)
    expect(workspace.calls[0]).toEqual(workspace.calls[1])
  })
  it('rejects changed retry intent and preserves last answer', async () => {
    const store = answerReview(),
      workspace = useTestWorkspace()
    workspace.failure = failure
    await store.submitStatus()
    store.selectRating('forgot')
    expect((await store.submitStatus()).error.code).toBe('DUPLICATE_SUBMISSION')
    expect(store.session.rating).toBe('forgot')
    expect(workspace.calls).toHaveLength(1)
  })
  it('skips a deleted queued question without counting completion or inserting new questions', () => {
    const store = answerReview(),
      workspace = useTestWorkspace()
    workspace.db.questions = workspace.db.questions.filter(
      (q) => q.id !== 'q-stack-01',
    )
    expect(store.currentQuestion.id).toBe('q-binary-01')
    expect(store.progress).toMatchObject({ completed: 0, total: 1 })
    expect(store.session.answerCode).toBe('')
  })
  it('resets review on import and ignores a late transaction response', async () => {
    const store = answerReview(),
      workspace = useTestWorkspace()
    let finish
    vi.spyOn(workspace, 'execute').mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const pending = store.submitStatus()
    workspace.importEpoch++
    finish({
      ok: true,
      value: { data: { id: 'late' }, revision: 1, changedIds: [] },
    })
    expect((await pending).error.code).toBe('REQUEST_CANCELLED')
    expect(store.session).toBe(null)
    expect(store.results).toEqual([])
  })
  it('practice records snapshot once, leaves original questions identical, and explicit retrain uses new attempt', async () => {
    const store = answerPractice(),
      workspace = useTestWorkspace(),
      questions = JSON.stringify(workspace.db.questions)
    const id = store.attempt.attemptId
    expect((await store.submitStatus()).value.data.isCorrect).toBe(null)
    expect((await store.submitStatus()).ok).toBe(true)
    expect(workspace.calls).toHaveLength(1)
    expect(JSON.stringify(workspace.db.questions)).toBe(questions)
    expect(store.setCode('changed').ok).toBe(false)
    store.startAttempt({ exerciseId: 'ex-binary-first' })
    expect(store.attempt.attemptId).not.toBe(id)
    expect(store.attempt.code).toBe('')
  })
  it('practice retains same attempt and payload after failure and resets on import', async () => {
    const store = answerPractice(),
      workspace = useTestWorkspace()
    workspace.failure = failure
    await store.submitStatus()
    expect(store.attempt.code).toBe('return -1;')
    workspace.failure = null
    await store.submitStatus()
    expect(workspace.calls[0]).toEqual(workspace.calls[1])
    workspace.importEpoch++
    expect(store.attempt).toBe(null)
    expect(store.currentExercise).toBe(null)
  })
  it('surfaces repository failure, filters one collection, and rejects invalid sources', async () => {
    const store = usePracticeStore()
    vi.mocked(loadLocal).mockResolvedValue({ ok: false, error: failure })
    expect((await store.loadExercises()).ok).toBe(false)
    expect(store.loading).toBe(false)
    expect(
      store.findExercises({
        mode: 'tag',
        tagIds: ['tag-binary'],
        q: '',
        sort: 'created-desc',
      }),
    ).toHaveLength(1)
    expect(store.startAttempt({ exerciseId: 'missing' }).error.code).toBe(
      'NOT_FOUND',
    )
    expect(
      store.startAttempt({
        exerciseId: 'ex-binary-first',
        sourceQuestionId: 'missing',
      }).error.code,
    ).toBe('NOT_FOUND')
  })
})
describe('AI store context, availability and cancellation', () => {
  it('returns unavailable without a fabricated message or data mutation', async () => {
    const ai = useAiStore(),
      workspace = useTestWorkspace(),
      before = JSON.stringify(workspace.db)
    expect(
      (
        await ai.sendMessage({
          questionId: 'q-binary-01',
          text: '提示',
          includeCode: false,
          requestId: 'r',
        })
      ).error.code,
    ).toBe('AI_UNAVAILABLE')
    expect(ai.sessionsByQuestionId).toEqual({})
    expect(JSON.stringify(workspace.db)).toBe(before)
  })
  it('isolates histories by question ID and omits code by default', async () => {
    const ai = useAiStore()
    ai.availability.chat = true
    vi.mocked(client.chat).mockResolvedValue({
      ok: true,
      value: { requestId: 'r', answer: 'real service stub' },
    })
    await ai.sendMessage({
      questionId: 'q-binary-01',
      text: '提示',
      includeCode: false,
      requestId: 'r',
    })
    expect(client.chat.mock.calls[0][0].questionContext.code).toBeUndefined()
    expect(ai.sessionsByQuestionId['q-binary-01']).toHaveLength(2)
    expect(ai.sessionsByQuestionId['q-stack-01']).toBeUndefined()
  })
  it('ignores cancelled late responses, clear invalidates pending context, import clears all histories', async () => {
    const ai = useAiStore(),
      workspace = useTestWorkspace()
    ai.availability.chat = true
    let finish
    vi.mocked(client.chat).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const pending = ai.sendMessage({
      questionId: 'q-binary-01',
      text: '提示',
      includeCode: false,
      requestId: 'r',
    })
    ai.clearConversation('q-binary-01')
    finish({ ok: true, value: { answer: 'late' } })
    expect((await pending).error.code).toBe('REQUEST_CANCELLED')
    expect(ai.sessionsByQuestionId).toEqual({})
    workspace.importEpoch++
    expect(ai.sessionsByQuestionId).toEqual({})
    expect(ai.pendingByRequestId).toEqual({})
  })
  it('validates generated references and allows practice to start an AI session without storing a second database', async () => {
    const ai = useAiStore(),
      practice = usePracticeStore()
    ai.availability.generate = true
    const exercise = {
      ...cloneFixture().exercises[0],
      id: 'ai-new',
      sourceType: 'ai',
    }
    vi.mocked(client.generate).mockResolvedValue({
      ok: true,
      value: { exercises: [exercise] },
    })
    const response = await ai.generateExercises(
      {
        tagIds: ['tag-binary'],
        chapterId: 'ch-search',
        sourceQuestionId: null,
        language: 'javascript',
        difficulty: 'medium',
        direction: 'same',
        count: 1,
      },
      'request-new',
    )
    expect(response.ok).toBe(true)
    practice.generatedExercises = response.value
    expect(practice.startAttempt({ exerciseId: 'ai-new' }).ok).toBe(true)
    expect(useTestWorkspace().db.exercises.some((e) => e.id === 'ai-new')).toBe(
      false,
    )
  })
})
