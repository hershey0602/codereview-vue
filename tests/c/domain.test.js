import { describe, expect, it, vi } from 'vitest'
vi.mock('../../src/domain/dates.js', () => ({
  // Inject D's calendar port to test C's mapping; D's implementation needs G2 verification.
  addCalendarDays: (day, days) => {
    const [y, m, d] = day.split('-').map(Number)
    const date = new Date(Date.UTC(y, m - 1, d + days))
    return date.toISOString().slice(0, 10)
  },
}))
import { buildQueue, schedule } from '../../src/domain/reviewRules.js'
import {
  filterExercises,
  validExercise,
} from '../../src/domain/practiceRules.js'
import { reviewCommands } from '../../src/domain/commands/review.js'
import { practiceCommands } from '../../src/domain/commands/practice.js'
import {
  parsePracticeQuery,
  parseReviewQuery,
} from '../../src/domain/query/session.js'
import {
  cloneFixture,
  context,
  practicePayload,
  reviewPayload,
} from './support.js'
const submitReview = reviewCommands['review.submit'],
  submitPractice = practiceCommands['practice.submit']

describe('C01–C04 queue, calendar mapping, pure commands', () => {
  it('orders fixture due IDs and excludes mastered even with a legacy overdue date', () => {
    const db = cloneFixture()
    db.questions[2].nextReviewDate = '2000-01-01'
    expect(buildQueue(db, { mode: 'due' }, '2026-12-02')).toEqual([
      'q-stack-01',
      'q-binary-01',
    ])
    expect(buildQueue(db, { mode: 'free' }, '2026-12-02')).toContain(
      'q-mastered-01',
    )
    expect(
      buildQueue(db, { mode: 'single', questionId: 'missing' }, '2026-12-02'),
    ).toEqual([])
    expect(
      buildQueue(db, { mode: 'due', courseId: 'missing' }, '2026-12-02'),
    ).toEqual([])
  })
  it('caps free at 20, places null last and uses createdAt/id tie breaks', () => {
    const db = cloneFixture()
    db.questions = Array.from({ length: 25 }, (_, i) => ({
      ...db.questions[0],
      id: `id-${String(i).padStart(2, '0')}`,
    })).reverse()
    const before = JSON.stringify(db)
    expect(buildQueue(db, { mode: 'free' }, '2026-12-02')).toEqual(
      Array.from({ length: 20 }, (_, i) => `id-${String(i).padStart(2, '0')}`),
    )
    expect(JSON.stringify(db)).toBe(before)
    const regular = cloneFixture()
    expect(buildQueue(regular, { mode: 'free' }, '2026-12-02').at(-1)).toBe(
      'q-mastered-01',
    )
  })
  it.each([
    ['2026-12-31', 'forgot', '2027-01-01', 'weak'],
    ['2024-02-28', 'forgot', '2024-02-29', 'weak'],
    ['2024-02-28', 'uncertain', '2024-03-02', 'learning'],
    ['2026-01-30', 'uncertain', '2026-02-02', 'learning'],
    ['2026-12-02', 'mastered', null, 'mastered'],
  ])(
    'maps %s/%s through the injected calendar',
    (day, rating, nextReviewDate, mastery) => {
      expect(schedule(rating, day)).toEqual({ mastery, nextReviewDate })
    },
  )
  it('rejects invalid rating without accepting an alternate enum', () =>
    expect(() => schedule('understood', '2026-12-02')).toThrow())
  it.each(['forgot', 'uncertain', 'mastered'])(
    'writes %s question and historical log together',
    (rating) => {
      const db = cloneFixture()
      const result = submitReview(db, reviewPayload({ rating }), context())
      expect(result.ok).toBe(true)
      expect(result.value.changedIds).toEqual([
        'q-binary-01',
        result.value.data.id,
      ])
      expect(db.questions[0].nextReviewDate).toBe(
        result.value.data.nextReviewDate,
      )
      db.questions[0].title = 'changed'
      db.questions[0].tagIds.push('tag-stack')
      expect(result.value.data.questionTitleSnapshot).toBe(
        '二分查找边界更新遗漏',
      )
      expect(result.value.data.tagIdsSnapshot).toEqual([
        'tag-binary',
        'tag-boundary',
      ])
    },
  )
  it('reactivates a mastered question only through explicit review', () => {
    const db = cloneFixture()
    expect(
      submitReview(
        db,
        reviewPayload({ questionId: 'q-mastered-01', rating: 'forgot' }),
        context(),
      ).ok,
    ).toBe(true)
    expect(db.questions[2]).toMatchObject({
      mastery: 'weak',
      nextReviewDate: '2026-12-03',
    })
  })
  it('reuses persistent log and rejects different payload without mutating', () => {
    const db = cloneFixture(),
      payload = reviewPayload()
    const first = submitReview(db, payload, context())
    const before = JSON.stringify(db)
    const repeat = submitReview(
      db,
      { ...payload, commandId: 'another' },
      context('2027-01-01'),
    )
    expect(repeat.value.data.id).toBe(first.value.data.id)
    expect(repeat.value.changedIds).toEqual([])
    expect(
      submitReview(db, { ...payload, rating: 'forgot' }, context()).error.code,
    ).toBe('DUPLICATE_SUBMISSION')
    expect(JSON.stringify(db)).toBe(before)
  })
  it.each([
    { answerCode: '  ' },
    { answerCode: 'a'.repeat(20001) },
    { rating: 'partial' },
    { commandId: '' },
    { questionId: 'missing' },
  ])('rejects invalid review %j', (extra) => {
    const db = cloneFixture(),
      before = JSON.stringify(db)
    expect(submitReview(db, reviewPayload(extra), context()).ok).toBe(false)
    expect(JSON.stringify(db)).toBe(before)
  })
})
describe('C05–C07 programming exercises and snapshots', () => {
  it('uses OR tags, AND title, chapters, stable sorting and empty results', () => {
    const base = cloneFixture().exercises[0]
    const all = [
      base,
      {
        ...base,
        id: 'stack',
        title: '栈训练',
        tagIds: ['tag-stack'],
        chapterId: 'ch-stack',
      },
    ]
    const filter = {
      mode: 'tag',
      tagIds: ['tag-stack', 'tag-binary'],
      q: '',
      sort: 'title-asc',
    }
    expect(filterExercises(all, filter)).toHaveLength(2)
    expect(
      filterExercises(all, { ...filter, q: '二分' }).map((e) => e.id),
    ).toEqual([base.id])
    expect(
      filterExercises(all, {
        ...filter,
        mode: 'chapter',
        chapterId: 'ch-stack',
      }).map((e) => e.id),
    ).toEqual(['stack'])
    expect(filterExercises(all, { ...filter, q: '不存在' })).toEqual([])
    expect(filterExercises([{ ...base, options: [] }], filter)).toEqual([])
  })
  it.each(['needs_work', 'partial', 'understood'])(
    'records %s and never mutates original questions',
    (selfRating) => {
      const db = cloneFixture(),
        questions = JSON.stringify(db.questions)
      const payload = practicePayload({ selfRating })
      const response = submitPractice(db, payload, context())
      expect(response.ok).toBe(true)
      expect(response.value.data.isCorrect).toBe(null)
      expect(JSON.stringify(db.questions)).toBe(questions)
      payload.exerciseSnapshot.title = 'changed'
      expect(response.value.data.exerciseSnapshot.title).not.toBe('changed')
    },
  )
  it('supports AI snapshot with null chapter and source', () => {
    const db = cloneFixture(),
      exercise = {
        ...db.exercises[0],
        id: 'ai',
        chapterId: null,
        sourceType: 'ai',
        verified: false,
      }
    const result = submitPractice(
      db,
      practicePayload({ sourceQuestionId: null, exerciseSnapshot: exercise }),
      context(),
    )
    expect(result.value.data.courseIdSnapshot).toBe(null)
  })
  it('deduplicates attempts, rejects changed snapshot and allows explicit new attempt', () => {
    const db = cloneFixture(),
      payload = practicePayload()
    const first = submitPractice(db, payload, context())
    expect(submitPractice(db, payload, context()).value.data.id).toBe(
      first.value.data.id,
    )
    expect(
      submitPractice(
        db,
        {
          ...payload,
          exerciseSnapshot: { ...payload.exerciseSnapshot, title: 'different' },
        },
        context(),
      ).error.code,
    ).toBe('DUPLICATE_SUBMISSION')
    expect(
      submitPractice(db, { ...payload, attemptId: 'retry-new' }, context()).ok,
    ).toBe(true)
    expect(db.practiceLogs).toHaveLength(5)
  })
  it.each([
    { submittedCode: '' },
    { sourceQuestionId: 'missing' },
    { selfRating: 'mastered' },
  ])('rejects invalid practice %j', (extra) => {
    const db = cloneFixture(),
      before = JSON.stringify(db)
    expect(submitPractice(db, practicePayload(extra), context()).ok).toBe(false)
    expect(JSON.stringify(db)).toBe(before)
  })
  it.each([{ options: ['A'] }, { referenceCode: '' }, { tagIds: ['missing'] }])(
    'rejects malformed exercise %j',
    (extra) => {
      const db = cloneFixture()
      expect(validExercise({ ...db.exercises[0], ...extra }, db)).toBe(false)
    },
  )
})
describe('C11 query contracts', () => {
  it('keeps valid routes and removes missing/array/invalid IDs with warnings', () => {
    const db = cloneFixture()
    expect(
      parseReviewQuery({ mode: 'single', questionId: 'q-mastered-01' }, db)
        .start,
    ).toEqual({ mode: 'single', questionId: 'q-mastered-01' })
    const bad = parseReviewQuery(
      { mode: 'single', questionId: ['bad'], courseId: 'missing' },
      db,
    )
    expect(bad.start.mode).toBe('due')
    expect(bad.warnings.length).toBeGreaterThan(0)
    expect(
      parsePracticeQuery(
        { mode: 'rule', tagId: 'missing', sourceQuestionId: 'missing' },
        db,
      ),
    ).toMatchObject({ mode: 'tag', tagId: null, sourceQuestionId: null })
  })
})
