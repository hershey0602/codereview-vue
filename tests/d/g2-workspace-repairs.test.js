import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { fixtureDb, jsonFile } from './fixture.js'
import { STORAGE_KEY } from '../../src/domain/constants.js'

vi.mock('../../src/domain/commands/index.js', async () => {
  const { fail, ok } = await import('../../src/domain/validation.js')
  const { importCommands } = await import('../../src/domain/commands/import.js')
  const createQuestion = (draft, payload, ctx) => {
    const question = {
      ...payload.input,
      id: ctx.nextId(),
      favorite: false,
      mastery: 'weak',
      nextReviewDate: ctx.today,
      createdAt: ctx.now,
      updatedAt: ctx.now,
    }
    draft.questions.push(question)
    return ok({ data: question, changedIds: [question.id] })
  }
  const reviewSubmit = (draft, payload, ctx) => {
    const question = draft.questions.find((q) => q.id === payload.questionId)
    if (!question) return fail('NOT_FOUND', '题目不存在')
    const chapter = draft.chapters.find((c) => c.id === question.chapterId)
    const log = {
      id: ctx.nextId(),
      sessionId: payload.sessionId,
      questionId: question.id,
      reviewedAt: ctx.now,
      rating: payload.rating,
      answerCode: payload.answerCode,
      nextReviewDate: payload.rating === 'mastered' ? null : ctx.today,
      tagIdsSnapshot: [...question.tagIds],
      chapterIdSnapshot: question.chapterId,
      courseIdSnapshot: chapter?.courseId ?? null,
      questionTitleSnapshot: question.title,
    }
    draft.reviewLogs.push(log)
    return ok({ data: log, changedIds: [log.id] })
  }
  const practiceSubmit = (draft, payload, ctx) => {
    const snapshot = payload.exerciseSnapshot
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
      courseIdSnapshot: null,
      exerciseSnapshot: snapshot,
    }
    draft.practiceLogs.push(log)
    return ok({ data: log, changedIds: [log.id] })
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

function newStore() {
  const pinia = createPinia()
  setActivePinia(pinia)
  return useWorkspaceStore()
}

function seedFixture() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fixtureDb()))
}

function questionInput(overrides = {}) {
  const source = fixtureDb().questions[0]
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
  return {
    ...Object.fromEntries(
      keys.map((key) => [key, JSON.parse(JSON.stringify(source[key]))]),
    ),
    ...overrides,
  }
}

function practicePayload(overrides = {}) {
  return {
    attemptId: 'attempt-g2-1',
    sessionId: 'session-g2-1',
    exerciseSnapshot: JSON.parse(JSON.stringify(fixtureDb().exercises[0])),
    sourceQuestionId: null,
    submittedCode: 'return 0;',
    selfRating: 'understood',
    commandId: 'cmd-g2-1',
    ...overrides,
  }
}

function reviewPayload(overrides = {}) {
  return {
    sessionId: 'session-g2-review',
    questionId: 'q-binary-01',
    rating: 'forgot',
    answerCode: '  return -1;\n',
    commandId: 'cmd-g2-review',
    ...overrides,
  }
}

beforeEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
  vi.useRealTimers()
  newStore()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  localStorage.clear()
})

describe('G2-01 end-to-end content preservation', () => {
  const CONTENT = {
    rawStatement: '\t原题面第一行\n\n  第二行  \n',
    description: '\n  题面说明\n',
    sampleInput: '  1 2 3\n',
    sampleOutput: '\t42\n',
    wrongCode: '  return -1;\n',
    referenceCode: '\n\treturn 0;\n',
    note: '  手写笔记\n',
  }

  it('keeps exact text through create, review, practice, reload and restore', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const title = '  保留原文题  '
    const created = await store.execute(
      'notebook.createQuestion',
      {
        input: questionInput({ title, ...CONTENT }),
        commandId: 'cmd-g2-create',
      },
      { expectedRevision: 0 },
    )
    expect(created.ok).toBe(true)

    const reviewed = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 1,
    })
    expect(reviewed.ok).toBe(true)

    const snapshot = JSON.parse(JSON.stringify(fixtureDb().exercises[0]))
    snapshot.referenceCode = '\treturn mid;\n'
    const practiced = await store.execute(
      'practice.submit',
      practicePayload({
        exerciseSnapshot: snapshot,
        submittedCode: '  return 0;\n',
      }),
      { expectedRevision: 2 },
    )
    expect(practiced.ok).toBe(true)

    const question = store.db.questions.at(-1)
    expect(question.title).toBe(title)
    for (const [key, value] of Object.entries(CONTENT))
      expect(question[key]).toBe(value)
    expect(store.db.reviewLogs.at(-1).answerCode).toBe('  return -1;\n')
    expect(store.db.reviewLogs.at(-1).questionTitleSnapshot).toBe(
      fixtureDb().questions[0].title,
    )
    expect(store.db.practiceLogs.at(-1).submittedCode).toBe('  return 0;\n')
    expect(store.db.practiceLogs.at(-1).exerciseSnapshot.referenceCode).toBe(
      '\treturn mid;\n',
    )

    // A fresh store reloads the same bytes from localStorage.
    const reloaded = newStore()
    expect(reloaded.initialize().ok).toBe(true)
    const reloadedQuestion = reloaded.db.questions.at(-1)
    for (const [key, value] of Object.entries(CONTENT))
      expect(reloadedQuestion[key]).toBe(value)

    // Export and restore through a confirmed preview keeps every character.
    const preview = await createImportPreview(
      jsonFile(reloaded.db),
      reloaded.db,
    )
    expect(preview.ok).toBe(true)
    const restored = await reloaded.replaceFromImport(preview.value.previewId)
    expect(restored.ok).toBe(true)
    const restoredQuestion = reloaded.db.questions.at(-1)
    for (const [key, value] of Object.entries(CONTENT))
      expect(restoredQuestion[key]).toBe(value)
    expect(reloaded.db.reviewLogs.at(-1).answerCode).toBe('  return -1;\n')
  })
})

describe('G2-03 damaged snapshot recovery through a confirmed preview', () => {
  const BROKEN = '{broken snapshot'

  async function brokenStore() {
    localStorage.setItem(STORAGE_KEY, BROKEN)
    const store = newStore()
    const result = store.initialize()
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('CORRUPTED_DATA')
    expect(store.initializationError?.code).toBe('CORRUPTED_DATA')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN)
    return store
  }

  it('restores a broken snapshot and reloads it in a new store', async () => {
    const store = await brokenStore()
    const preview = await createImportPreview(jsonFile(fixtureDb()), store.db)
    expect(preview.ok).toBe(true)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN)

    const result = await store.replaceFromImport(preview.value.previewId)
    expect(result.ok).toBe(true)
    expect(store.initializationError).toBe(null)
    expect(store.db.questions).toEqual(fixtureDb().questions)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY))).toEqual(store.db)
    expect(store.importEpoch).toBe(1)

    const reloaded = newStore()
    expect(reloaded.initialize().ok).toBe(true)
    expect(reloaded.initializationError).toBe(null)
    expect(reloaded.db.questions).toEqual(fixtureDb().questions)
  })

  it('restores structurally damaged but parseable JSON', async () => {
    const damaged = fixtureDb()
    damaged.chapters[0] = null
    const raw = JSON.stringify(damaged)
    localStorage.setItem(STORAGE_KEY, raw)
    const store = newStore()
    expect(store.initialize().ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw)

    const preview = await createImportPreview(jsonFile(fixtureDb()), store.db)
    expect(preview.ok).toBe(true)
    expect((await store.replaceFromImport(preview.value.previewId)).ok).toBe(
      true,
    )
    expect(store.initializationError).toBe(null)
    expect(store.db.chapters).toEqual(fixtureDb().chapters)
  })

  it('refuses to overwrite when the damaged raw string changed after the preview', async () => {
    const store = await brokenStore()
    const preview = await createImportPreview(jsonFile(fixtureDb()), store.db)
    expect(preview.ok).toBe(true)

    localStorage.setItem(STORAGE_KEY, 'another broken string')
    const result = await store.replaceFromImport(preview.value.previewId)
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STALE_REVISION')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('another broken string')
    expect(store.importEpoch).toBe(0)
  })

  it('refuses to overwrite a valid snapshot written by another tab', async () => {
    const store = await brokenStore()
    const preview = await createImportPreview(jsonFile(fixtureDb()), store.db)
    expect(preview.ok).toBe(true)

    const later = JSON.stringify(fixtureDb())
    localStorage.setItem(STORAGE_KEY, later)
    const result = await store.replaceFromImport(preview.value.previewId)
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STALE_REVISION')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(later)
  })

  it('rejects unknown, expired and invalid preview ids without writing', async () => {
    const store = await brokenStore()
    const unknown = await store.replaceFromImport('unknown-preview')
    expect(unknown.ok).toBe(false)
    expect(unknown.error.code).toBe('NOT_FOUND')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN)

    const notAString = await store.replaceFromImport(42)
    expect(notAString.ok).toBe(false)
    expect(notAString.error.code).toBe('VALIDATION_ERROR')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN)

    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-02T04:00:00.000Z'))
    const timed = await createImportPreview(jsonFile(fixtureDb()), store.db)
    expect(timed.ok).toBe(true)
    vi.setSystemTime(new Date('2026-12-02T04:11:00.000Z'))
    const expired = await store.replaceFromImport(timed.value.previewId)
    expect(expired.ok).toBe(false)
    expect(expired.error.code).toBe('VALIDATION_ERROR')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN)
    vi.useRealTimers()
  })

  it('rejects an invalid backup before any recovery is attempted', async () => {
    const store = await brokenStore()
    const damaged = fixtureDb()
    damaged.chapters[0] = null
    const preview = await createImportPreview(jsonFile(damaged), store.db)
    expect(preview.ok).toBe(false)
    const result = await store.replaceFromImport('unused-preview')
    expect(result.ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN)
  })

  it('keeps ordinary commands rejecting damaged storage', async () => {
    const store = await brokenStore()
    const created = await store.execute(
      'notebook.createQuestion',
      { input: questionInput(), commandId: 'cmd-damaged-create' },
      { expectedRevision: 0 },
    )
    expect(created.ok).toBe(false)
    expect(created.error.code).toBe('CORRUPTED_DATA')
    const reviewed = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    expect(reviewed.ok).toBe(false)
    expect(reviewed.error.code).toBe('CORRUPTED_DATA')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN)
  })

  for (const [label, errorName, expectedCode] of [
    ['quota', 'QuotaExceededError', 'STORAGE_FULL'],
    ['security', 'SecurityError', 'STORAGE_UNAVAILABLE'],
  ])
    it(`keeps every in-memory state unchanged when recovery write fails: ${label}`, async () => {
      const store = await brokenStore()
      const preview = await createImportPreview(jsonFile(fixtureDb()), store.db)
      expect(preview.ok).toBe(true)
      const beforeDb = JSON.stringify(store.db)
      const beforeRevision = store.revision

      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        const error = new Error('injected write failure')
        error.name = errorName
        throw error
      })
      const result = await store.replaceFromImport(preview.value.previewId)
      expect(result.ok).toBe(false)
      expect(result.error.code).toBe(expectedCode)
      expect(localStorage.getItem(STORAGE_KEY)).toBe(BROKEN)
      expect(JSON.stringify(store.db)).toBe(beforeDb)
      expect(store.revision).toBe(beforeRevision)
      expect(store.importEpoch).toBe(0)
      expect(store.initializationError?.code).toBe('CORRUPTED_DATA')
    })

  it('rejects a preview created before a revision change on a healthy db', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const preview = await createImportPreview(jsonFile(fixtureDb()), store.db)
    expect(preview.ok).toBe(true)
    const changed = await store.execute('review.submit', reviewPayload(), {
      expectedRevision: 0,
    })
    expect(changed.ok).toBe(true)
    const result = await store.replaceFromImport(preview.value.previewId)
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STALE_REVISION')
    expect(store.importEpoch).toBe(0)
  })
})

describe('G2-06 persistent practice deduplication includes sessionId', () => {
  async function seededPractice() {
    seedFixture()
    const store = newStore()
    store.initialize()
    const payload = practicePayload()
    const first = await store.execute('practice.submit', payload, {
      expectedRevision: 0,
    })
    expect(first.ok).toBe(true)
    return { store, payload }
  }

  it('reuses the persisted log for identical payloads in the same and a fresh store', async () => {
    const { store, payload } = await seededPractice()
    const rawBefore = localStorage.getItem(STORAGE_KEY)
    const retry = await store.execute(
      'practice.submit',
      { ...payload, commandId: 'cmd-g2-retry' },
      { expectedRevision: store.revision },
    )
    expect(retry.ok).toBe(true)
    expect(store.db.practiceLogs).toHaveLength(4)
    expect(store.revision).toBe(1)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(rawBefore)

    const fresh = newStore()
    expect(fresh.initialize().ok).toBe(true)
    const afterReload = await fresh.execute(
      'practice.submit',
      { ...payload, commandId: 'cmd-g2-after-reload' },
      { expectedRevision: fresh.revision },
    )
    expect(afterReload.ok).toBe(true)
    expect(fresh.db.practiceLogs).toHaveLength(4)
    expect(fresh.revision).toBe(1)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(rawBefore)
  })

  for (const [label, change] of [
    ['sessionId', { sessionId: 'different-session' }],
    ['submittedCode', { submittedCode: 'return 1;' }],
    ['selfRating', { selfRating: 'partial' }],
    ['sourceQuestionId', { sourceQuestionId: 'q-binary-01' }],
    [
      'exerciseSnapshot',
      {
        exerciseSnapshot: { ...fixtureDb().exercises[0], title: '另一份快照' },
      },
    ],
  ])
    it(`rejects a changed ${label} on a persisted attempt`, async () => {
      const { store, payload } = await seededPractice()
      const rawBefore = localStorage.getItem(STORAGE_KEY)
      const result = await store.execute(
        'practice.submit',
        { ...payload, ...change, commandId: `cmd-conflict-${label}` },
        { expectedRevision: store.revision },
      )
      expect(result.ok).toBe(false)
      expect(result.error.code).toBe('DUPLICATE_SUBMISSION')
      expect(store.db.practiceLogs).toHaveLength(4)
      expect(store.revision).toBe(1)
      expect(localStorage.getItem(STORAGE_KEY)).toBe(rawBefore)
    })

  it('creates a new practice log for a new attemptId', async () => {
    const { store, payload } = await seededPractice()
    const next = await store.execute(
      'practice.submit',
      {
        ...payload,
        attemptId: 'attempt-g2-2',
        commandId: 'cmd-g2-new-attempt',
      },
      { expectedRevision: store.revision },
    )
    expect(next.ok).toBe(true)
    expect(store.db.practiceLogs).toHaveLength(5)
    expect(store.revision).toBe(2)
  })

  it('keeps review session+question deduplication and commandId cache behaviour', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const payload = reviewPayload()
    const first = await store.execute('review.submit', payload, {
      expectedRevision: 0,
    })
    expect(first.ok).toBe(true)

    const cached = await store.execute('review.submit', payload, {
      expectedRevision: 9,
    })
    expect(cached.ok).toBe(true)
    expect(cached.value).toEqual(first.value)

    const conflict = await store.execute(
      'review.submit',
      { ...payload, rating: 'mastered' },
      { expectedRevision: store.revision },
    )
    expect(conflict.ok).toBe(false)
    expect(conflict.error.code).toBe('DUPLICATE_SUBMISSION')
    expect(store.db.reviewLogs).toHaveLength(2)
    expect(store.revision).toBe(1)
  })

  it('reuses a persisted review log after a fresh store reload', async () => {
    seedFixture()
    const store = newStore()
    store.initialize()
    const payload = reviewPayload({ sessionId: 'session-review-dedup' })
    expect(
      (await store.execute('review.submit', payload, { expectedRevision: 0 }))
        .ok,
    ).toBe(true)
    const rawBefore = localStorage.getItem(STORAGE_KEY)

    const fresh = newStore()
    expect(fresh.initialize().ok).toBe(true)
    const retry = await fresh.execute(
      'review.submit',
      { ...payload, commandId: 'cmd-review-retry' },
      { expectedRevision: fresh.revision },
    )
    expect(retry.ok).toBe(true)
    expect(fresh.db.reviewLogs).toHaveLength(2)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(rawBefore)

    const changed = await fresh.execute(
      'review.submit',
      { ...payload, answerCode: 'return 1;', commandId: 'cmd-review-changed' },
      { expectedRevision: fresh.revision },
    )
    expect(changed.error.code).toBe('DUPLICATE_SUBMISSION')
  })
})
