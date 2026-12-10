import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { fixtureDb, jsonFile } from './fixture.js'
import { STORAGE_KEY } from '../../src/domain/constants.js'
import { addCalendarDays } from '../../src/domain/dates.js'

vi.mock('../../src/domain/commands/index.js', async () => {
  const { fail, ok } = await import('../../src/domain/validation.js')
  const { importCommands } = await import('../../src/domain/commands/import.js')
  const reviewSubmit = (draft, payload, ctx) => {
    const question = draft.questions.find((q) => q.id === payload.questionId)
    if (!question) return fail('NOT_FOUND', '题目不存在')
    const date =
      payload.rating === 'mastered'
        ? null
        : addCalendarDays(ctx.today, payload.rating === 'forgot' ? 1 : 3)
    question.mastery =
      payload.rating === 'mastered'
        ? 'mastered'
        : payload.rating === 'forgot'
          ? 'weak'
          : 'learning'
    question.nextReviewDate = date
    const chapter = draft.chapters.find((c) => c.id === question.chapterId)
    const log = {
      id: ctx.nextId(),
      sessionId: payload.sessionId,
      questionId: question.id,
      reviewedAt: ctx.now,
      rating: payload.rating,
      answerCode: payload.answerCode,
      nextReviewDate: date,
      tagIdsSnapshot: [...question.tagIds],
      chapterIdSnapshot: question.chapterId,
      courseIdSnapshot: chapter?.courseId ?? 'course-ds',
      questionTitleSnapshot: question.title,
    }
    draft.reviewLogs.push(log)
    return ok({ data: log, changedIds: [question.id, log.id] })
  }
  const practiceSubmit = (draft, payload, ctx) => {
    const snapshot = payload.exerciseSnapshot
    const chapter = draft.chapters.find((c) => c.id === snapshot.chapterId)
    const log = {
      id: ctx.nextId(),
      attemptId: payload.attemptId,
      sessionId: payload.sessionId,
      exerciseId: snapshot.id,
      sourceQuestionId: payload.sourceQuestionId ?? null,
      submittedCode: payload.submittedCode,
      selfRating: payload.selfRating,
      isCorrect: null,
      answeredAt: ctx.now,
      tagIdsSnapshot: [...snapshot.tagIds],
      chapterIdSnapshot: snapshot.chapterId,
      courseIdSnapshot: chapter?.courseId ?? null,
      exerciseSnapshot: snapshot,
    }
    draft.practiceLogs.push(log)
    return ok({ data: log, changedIds: [log.id] })
  }
  const createQuestion = (draft, payload, ctx) => {
    const question = {
      ...payload.input,
      id: ctx.nextId(),
      favorite: false,
      mastery: 'weak',
      nextReviewDate: addCalendarDays(ctx.today, 1),
      createdAt: ctx.now,
      updatedAt: ctx.now,
    }
    draft.questions.push(question)
    return ok({ data: question, changedIds: [question.id] })
  }
  const unsupported = () => fail('INTERNAL_ERROR', '测试 fake 未实现该命令')
  return {
    commandHandlers: {
      'notebook.createQuestion': createQuestion,
      'review.submit': reviewSubmit,
      'practice.submit': practiceSubmit,
      ...importCommands,
      ...Object.fromEntries(
        [
          'notebook.updateQuestion',
          'notebook.deleteQuestion',
          'notebook.setFavorite',
          'directory.create',
          'directory.rename',
          'directory.delete',
        ].map((key) => [key, unsupported]),
      ),
    },
  }
})

import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { createImportPreview } from '../../src/services/importService.js'

const INPUT_KEYS = [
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

function seedFixture() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fixtureDb()))
}

function newStore() {
  const pinia = createPinia()
  setActivePinia(pinia)
  return useWorkspaceStore()
}

function questionInput() {
  const source = fixtureDb().questions[0]
  return Object.fromEntries(
    Object.entries(source).filter(([key]) => INPUT_KEYS.includes(key)),
  )
}

function reviewPayload(overrides = {}) {
  return {
    sessionId: 'session-1',
    questionId: 'q-binary-01',
    rating: 'forgot',
    answerCode: 'function search() { return -1; }',
    commandId: 'cmd-review-1',
    ...overrides,
  }
}

describe('workspace transactions with tests-only fake handlers', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    newStore()
  })

  it('loads an empty database once without seeding demo data', () => {
    const store = newStore()
    const result = store.initialize()
    expect(result.ok).toBe(true)
    expect(store.ready).toBe(true)
    expect(store.db.settings.initialized).toBe(false)
    expect(store.db.questions).toHaveLength(0)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('persists the chosen mode and reloads it on the next store', () => {
    const first = newStore()
    expect(first.initialize('personal').ok).toBe(true)
    expect(first.db.settings.initialized).toBe(true)
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy()
    const second = newStore()
    const result = second.initialize()
    expect(result.ok).toBe(true)
    expect(second.db.settings.initialized).toBe(true)
    expect(second.db.settings.mode).toBe('personal')
    expect(second.initialize('demo').ok).toBe(false)
  })

  it('persists demo mode and rebases demonstration due dates', () => {
    const store = newStore()
    expect(store.initialize('demo').ok).toBe(true)
    expect(store.db.settings.mode).toBe('demo')
    expect(store.db.questions).toHaveLength(3)
    expect(store.db.questions.some((q) => q.nextReviewDate !== null)).toBe(true)
  })

  it('commits a handler result once, validating and persisting the whole draft', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const result = await store.execute(
      'notebook.createQuestion',
      { input: questionInput(), commandId: 'cmd-create-1' },
      { expectedRevision: 0 },
    )
    expect(result.ok).toBe(true)
    expect(result.value.revision).toBe(1)
    expect(store.revision).toBe(1)
    expect(store.db.questions).toHaveLength(4)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).revision).toBe(1)
    expect(result.value.changedIds).toHaveLength(1)
  })

  it('rolls back both question and log when persistence fails', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const before = localStorage.getItem(STORAGE_KEY)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      const error = new Error('quota')
      error.name = 'QuotaExceededError'
      throw error
    })
    const result = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STORAGE_FULL')
    expect(store.revision).toBe(0)
    expect(store.db.questions[0].mastery).toBe('weak')
    expect(store.db.reviewLogs).toHaveLength(1)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('rejects stale revision from memory and from another tab', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const stale = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 9,
    })
    expect(stale.error.code).toBe('STALE_REVISION')
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY))
    raw.revision = 7
    localStorage.setItem(STORAGE_KEY, JSON.stringify(raw))
    const crossTab = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    expect(crossTab.error.code).toBe('STALE_REVISION')
    expect(store.db.reviewLogs).toHaveLength(1)
  })

  it('returns the original receipt for an identical command and rejects a conflicting payload', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const first = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    const again = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 5,
    })
    expect(again.ok).toBe(true)
    expect(again.value).toEqual(first.value)
    expect(store.db.reviewLogs).toHaveLength(2)
    const conflict = await store.execute(
      'review.submit',
      reviewPayload({ rating: 'mastered' }),
      { expectedRevision: 1 },
    )
    expect(conflict.ok).toBe(false)
    expect(conflict.error.code).toBe('DUPLICATE_SUBMISSION')
  })

  it('detects persistent duplicates after the in-memory cache is gone', async () => {
    seedFixture()
    const first = newStore()
    first.initialize()
    await first.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    const second = newStore()
    second.initialize()
    const retry = await second.execute(
      'review.submit',
      reviewPayload({ commandId: 'cmd-after-reload' }),
      { expectedRevision: second.revision },
    )
    expect(retry.ok).toBe(true)
    expect(second.db.reviewLogs).toHaveLength(2)
    expect(second.revision).toBe(1)
    const conflict = await second.execute(
      'review.submit',
      reviewPayload({ commandId: 'cmd-conflict', rating: 'mastered' }),
      { expectedRevision: second.revision },
    )
    expect(conflict.error.code).toBe('DUPLICATE_SUBMISSION')
  })

  it('detects a duplicate practice attempt by attemptId', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const db = fixtureDb()
    const payload = {
      attemptId: 'attempt-new-1',
      sessionId: 'practice-session-01',
      exerciseSnapshot: db.exercises[0],
      sourceQuestionId: null,
      submittedCode: 'function firstIndex() { return -1; }',
      selfRating: 'understood',
      commandId: 'cmd-practice-1',
    }
    const first = await store.execute('practice.submit', payload, {
      expectedRevision: 0,
    })
    expect(first.ok).toBe(true)
    const retry = await store.execute(
      'practice.submit',
      { ...payload, commandId: 'cmd-practice-2' },
      { expectedRevision: 1 },
    )
    expect(retry.ok).toBe(true)
    expect(store.db.practiceLogs).toHaveLength(4)
    expect(store.revision).toBe(1)
  })

  it('blocks commits after a cross-tab storage event', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    window.dispatchEvent(
      new StorageEvent('storage', { key: STORAGE_KEY, newValue: '{}' }),
    )
    const result = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STALE_REVISION')
  })

  it('atomically replaces the database from a preview and bumps importEpoch', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const changed = fixtureDb()
    changed.questions[0].title = '恢复后的标题'
    const preview = await createImportPreview(jsonFile(changed), store.db)
    expect(preview.ok).toBe(true)
    const result = await store.replaceFromImport(preview.value.previewId)
    expect(result.ok).toBe(true)
    expect(result.value.revision).toBe(1)
    expect(store.db.questions[0].title).toBe('恢复后的标题')
    expect(store.importEpoch).toBe(1)
    expect(
      JSON.parse(localStorage.getItem(STORAGE_KEY)).questions[0].title,
    ).toBe('恢复后的标题')
  })

  it('refuses a preview created before a revision change', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const preview = await createImportPreview(jsonFile(fixtureDb()), store.db)
    expect(preview.ok).toBe(true)
    await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    const result = await store.replaceFromImport(preview.value.previewId)
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STALE_REVISION')
    expect(store.importEpoch).toBe(0)
  })

  it('preserves corrupt storage instead of overwriting it', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const store = newStore()
    const result = store.initialize()
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('CORRUPTED_DATA')
    expect(store.initializationError?.code).toBe('CORRUPTED_DATA')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{not json')
  })
})
