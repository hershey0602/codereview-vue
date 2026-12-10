import { describe, expect, it } from 'vitest'
import { fixtureDb, TODAY } from './fixture.js'
import { validateDatabase } from '../../src/domain/validation.js'
import { calculateMetrics } from '../../src/domain/statistics.js'
import { dayFromStamp } from '../../src/domain/dates.js'

function metrics(db, filter = { courseId: null, range: 'all' }) {
  return calculateMetrics(validateDatabase(db).value, filter, TODAY)
}

describe('calculateMetrics with the frozen fixture', () => {
  it('matches the hand-calculated fixture expectations', () => {
    const result = metrics(fixtureDb())
    expect(result.questionTotal).toBe(3)
    expect(result.dueToday).toBe(1)
    expect(result.overdue).toBe(1)
    expect(result.masteryDistribution).toEqual({
      weak: 1,
      learning: 1,
      mastered: 1,
    })
    expect(result.reviewCount).toBe(1)
    expect(result.practiceCount).toBe(3)
    expect(result.practiceRatingDistribution).toEqual({
      needs_work: 1,
      partial: 0,
      understood: 2,
    })
    expect(result.practiceUnderstoodRate).toBeCloseTo(2 / 3, 10)
    expect(
      result.tagDistribution.find((t) => t.tagId === 'tag-binary').count,
    ).toBe(2)
  })

  it('does not add multi-tag denominators together', () => {
    const result = metrics(fixtureDb())
    const samples = result.weakTags.filter((item) =>
      ['tag-binary', 'tag-boundary'].includes(item.tagId),
    )
    expect(samples).toHaveLength(2)
    expect(samples.every((item) => item.sampleCount === 3)).toBe(true)
    expect(result.practiceCount).toBe(3)
  })

  it('returns null for a zero denominator instead of 0%', () => {
    const empty = fixtureDb()
    empty.reviewLogs = []
    empty.practiceLogs = []
    const result = metrics(empty, { courseId: null, range: '7d' })
    expect(result.practiceUnderstoodRate).toBeNull()
    expect(result.reviewCount).toBe(0)
    expect(result.practiceCount).toBe(0)
    expect(result.weakTags).toEqual([])
    expect(result.dailyReview.every((day) => day.count === 0)).toBe(true)
  })

  it('filters logs by historical course snapshot and question stock by current chapter', () => {
    const result = metrics(fixtureDb(), { courseId: 'course-ds', range: 'all' })
    expect(result.questionTotal).toBe(3)
    expect(result.reviewCount).toBe(1)
    const other = metrics(fixtureDb(), {
      courseId: 'course-missing',
      range: 'all',
    })
    expect(other.questionTotal).toBe(0)
    expect(other.reviewCount).toBe(0)
  })

  it('uses local-day buckets and includes both range endpoints', () => {
    const result = metrics(fixtureDb(), { courseId: null, range: '7d' })
    expect(result.dailyReview.at(-1).day).toBe(TODAY)
    const practiceDay = dayFromStamp(fixtureDb().practiceLogs[0].answeredAt)
    const index = result.dailyPractice.findIndex(
      (item) => item.day === practiceDay,
    )
    expect(index).toBeGreaterThanOrEqual(0)
    expect(result.dailyPractice[index].count).toBe(3)
    expect(result.activity[index].count).toBe(3)
    expect(result.dailyPractice).toHaveLength(7)
  })
})
