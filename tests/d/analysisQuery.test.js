import { describe, expect, it } from 'vitest'
import { parseAnalysisQuery } from '../../src/domain/query/analysis.js'
import { fixtureDb } from './fixture.js'

describe('parseAnalysisQuery', () => {
  it('accepts whitelisted range and course ids', () => {
    const { filter, warnings } = parseAnalysisQuery(
      { range: '7d', courseId: 'course-ds' },
      fixtureDb(),
    )
    expect(filter).toEqual({ range: '7d', courseId: 'course-ds' })
    expect(warnings).toEqual([])
  })

  it('falls back to 30 days and all courses with explicit warnings', () => {
    const { filter, warnings } = parseAnalysisQuery(
      { range: '1d', courseId: 'missing' },
      fixtureDb(),
    )
    expect(filter).toEqual({ range: '30d', courseId: null })
    expect(warnings).toHaveLength(2)
  })

  it('does not throw on malformed query values', () => {
    const { filter } = parseAnalysisQuery(
      { range: ['all', '7d'], courseId: [] },
      fixtureDb(),
    )
    expect(filter).toEqual({ range: 'all', courseId: null })
  })
})
