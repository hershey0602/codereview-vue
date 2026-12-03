import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { reviewCommands } from '../../src/domain/commands/review.js'
import { notebookCommands } from '../../src/domain/commands/notebook.js'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { STORAGE_KEY } from '../../src/domain/constants.js'
import { fixtureDb, TODAY } from './fixture.js'

// G2 probe: on a branch where C still ships G0 placeholders the suite skips.
// Once the real handlers land, these cases exercise them through D's single
// transaction coordinator (no test-only fake command map).
const probeDraft = fixtureDb()
const realHandlers = reviewCommands['review.submit'](
  probeDraft,
  {
    commandId: 'integration-probe',
    sessionId: 'probe-session',
    questionId: 'q-binary-01',
    rating: 'forgot',
    answerCode: 'return -1;',
  },
  {
    today: TODAY,
    now: `${TODAY}T04:00:00.000Z`,
    nextId: () => 'probe-log',
  },
).ok

const realNotebookHandlers = notebookCommands['notebook.createQuestion'](
  structuredClone(probeDraft),
  {
    commandId: 'integration-probe-b',
    input: {
      title: '探针',
      chapterId: 'ch-search',
      tagIds: [],
      language: 'javascript',
      difficulty: 'medium',
      rawStatement: '',
      description: '探针题目',
      sampleInput: '',
      sampleOutput: '',
      images: [],
      mergedImage: null,
      wrongCode: '',
      referenceCode: '',
      note: '',
    },
  },
  {
    today: TODAY,
    now: `${TODAY}T04:00:00.000Z`,
    nextId: () => 'probe-question',
  },
).ok

function newStore() {
  setActivePinia(createPinia())
  const store = useWorkspaceStore()
  expect(store.initialize().ok).toBe(true)
  return store
}

function seed() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fixtureDb()))
}

function reviewPayload(overrides = {}) {
  return {
    commandId: 'g2-review-1',
    sessionId: 'g2-review-session',
    questionId: 'q-binary-01',
    rating: 'uncertain',
    answerCode: 'function search() { return -1; }',
    ...overrides,
  }
}

function practicePayload(overrides = {}) {
  return {
    commandId: 'g2-practice-1',
    attemptId: 'g2-attempt-1',
    sessionId: 'g2-practice-session',
    exerciseSnapshot: fixtureDb().exercises[0],
    sourceQuestionId: 'q-binary-01',
    submittedCode: 'return -1;',
    selfRating: 'understood',
    ...overrides,
  }
}

describe.skipIf(!realHandlers)('G2 transactions with real C handlers', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date(`${TODAY}T04:00:00.000Z`))
    seed()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('commits a real review atomically and replays the same command intent', async () => {
    const store = newStore()
    const result = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    expect(result.ok).toBe(true)
    expect(result.value.revision).toBe(1)
    const question = store.db.questions.find((q) => q.id === 'q-binary-01')
    expect(question.mastery).toBe('learning')
    expect(question.nextReviewDate).toBe('2026-12-05')
    const log = store.db.reviewLogs.find(
      (l) => l.sessionId === 'g2-review-session',
    )
    expect(log.tagIdsSnapshot).toEqual(['tag-binary', 'tag-boundary'])
    expect(log.courseIdSnapshot).toBe('course-ds')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).revision).toBe(1)

    const replay = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 1,
    })
    expect(replay.ok).toBe(true)
    expect(replay.value.revision).toBe(1)
    expect(store.db.reviewLogs).toHaveLength(2)
    expect(store.revision).toBe(1)

    const sameSession = await store.execute(
      'review.submit',
      reviewPayload({ commandId: 'g2-review-2' }),
      { expectedRevision: 1 },
    )
    expect(sameSession.ok).toBe(true)
    expect(sameSession.value.revision).toBe(1)
    expect(store.db.reviewLogs).toHaveLength(2)

    const changedPayload = await store.execute(
      'review.submit',
      reviewPayload({ commandId: 'g2-review-3', rating: 'forgot' }),
      { expectedRevision: 1 },
    )
    expect(changedPayload.ok).toBe(false)
    expect(changedPayload.error.code).toBe('DUPLICATE_SUBMISSION')
    expect(store.db.reviewLogs).toHaveLength(2)
  })

  it('commits a real training attempt with self-rating only and no program correctness', async () => {
    const store = newStore()
    const result = await store.execute('practice.submit', practicePayload(), {
      expectedRevision: 0,
    })
    expect(result.ok).toBe(true)
    expect(result.value.revision).toBe(1)
    const log = store.db.practiceLogs.find(
      (l) => l.attemptId === 'g2-attempt-1',
    )
    expect(log.selfRating).toBe('understood')
    expect(log.isCorrect).toBe(null)
    expect(log.exerciseSnapshot.title).toBe(fixtureDb().exercises[0].title)
    expect(log.exerciseSnapshot).not.toHaveProperty('type')
    const retry = await store.execute(
      'practice.submit',
      practicePayload({ commandId: 'g2-practice-2', selfRating: 'needs_work' }),
      { expectedRevision: 1 },
    )
    expect(retry.ok).toBe(false)
    expect(retry.error.code).toBe('DUPLICATE_SUBMISSION')
    expect(store.db.practiceLogs).toHaveLength(4)
  })

  it('keeps both store and storage untouched when setItem fails', async () => {
    const store = newStore()
    const before = localStorage.getItem(STORAGE_KEY)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('write denied')
    })
    const result = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STORAGE_UNAVAILABLE')
    expect(store.revision).toBe(0)
    expect(store.db.reviewLogs).toHaveLength(1)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('refuses a stale revision after another tab writes', async () => {
    const store = newStore()
    const changed = fixtureDb()
    changed.revision = 1
    localStorage.setItem(STORAGE_KEY, JSON.stringify(changed))
    const result = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STALE_REVISION')
    expect(store.db.reviewLogs).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).revision).toBe(1)
  })
})

describe.skipIf(!realNotebookHandlers)(
  'G2 transaction with real B handler',
  () => {
    beforeEach(() => {
      localStorage.clear()
      vi.useFakeTimers()
      vi.setSystemTime(new Date(`${TODAY}T04:00:00.000Z`))
      seed()
    })

    afterEach(() => {
      vi.restoreAllMocks()
      vi.useRealTimers()
    })

    it('commits a real notebook.createQuestion and replays its intent', async () => {
      const store = newStore()
      const input = {
        title: 'G2 真实录入题',
        chapterId: 'ch-search',
        tagIds: ['tag-binary'],
        language: 'javascript',
        difficulty: 'medium',
        rawStatement: '',
        description: '二分边界示例',
        sampleInput: '',
        sampleOutput: '',
        images: [],
        mergedImage: null,
        wrongCode: '',
        referenceCode: 'return -1;',
        note: '',
      }
      const payload = { commandId: 'g2-create-1', input }
      const result = await store.execute('notebook.createQuestion', payload, {
        expectedRevision: 0,
      })
      expect(result.ok).toBe(true)
      expect(result.value.revision).toBe(1)
      const created = store.db.questions.find(
        (question) => question.title === 'G2 真实录入题',
      )
      expect(created).toBeTruthy()
      expect(created.mastery).toBe('weak')
      expect(created.nextReviewDate).toBe('2026-12-03')
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).revision).toBe(1)

      const replay = await store.execute('notebook.createQuestion', payload, {
        expectedRevision: 1,
      })
      expect(replay.ok).toBe(true)
      expect(replay.value.revision).toBe(1)
      expect(store.db.questions).toHaveLength(4)
    })
  },
)
