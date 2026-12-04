import { describe, expect, it } from 'vitest'
import { fixtureDb } from './fixture.js'
import {
  aggregateExercises,
  loadLocal,
} from '../../src/services/exerciseRepository.js'
import memberB from '../../src/data/exercises/member-b.json'
import memberC from '../../src/data/exercises/member-c.json'

const catalog = fixtureDb()
const fourMembersDelivered = memberB.length > 0 && memberC.length > 0

describe('exercise repository', () => {
  it('aggregates real member files with checked references', async () => {
    const result = await loadLocal()
    expect(result.ok).toBe(true)
    expect(result.value.length).toBeGreaterThanOrEqual(6)
    const ids = result.value.map((exercise) => exercise.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(
      result.value.every(
        (exercise) =>
          exercise.sourceType === 'local' &&
          !['type', 'options', 'correctOptionId'].some((key) =>
            Object.hasOwn(exercise, key),
          ),
      ),
    ).toBe(true)
  })

  it.skipIf(!fourMembersDelivered)(
    'includes checked questions from all four member files',
    async () => {
      const result = await loadLocal()
      expect(result.ok).toBe(true)
      const ids = result.value.map((exercise) => exercise.id)
      for (const prefix of ['ex-a-', 'ex-b-', 'ex-c-', 'ex-d-'])
        expect(
          ids.filter((id) => id.startsWith(prefix)).length,
        ).toBeGreaterThan(0)
      expect(
        result.value.every((exercise) => exercise.verified === false),
      ).toBe(true)
    },
  )

  it('rejects duplicate ids with the offending source', () => {
    const exercise = fixtureDb().exercises[0]
    const result = aggregateExercises(
      [
        { file: 'member-a.json', items: [exercise] },
        { file: 'member-d.json', items: [exercise] },
      ],
      catalog,
    )
    expect(result.ok).toBe(false)
    expect(result.error.message).toContain('member-d.json')
  })

  it('rejects unknown chapters, unknown tags and choice fields', () => {
    const base = fixtureDb().exercises[0]
    const unknownChapter = aggregateExercises(
      [
        {
          file: 'member-x.json',
          items: [{ ...base, id: 'ex-x-1', chapterId: 'missing' }],
        },
      ],
      catalog,
    )
    expect(unknownChapter.ok).toBe(false)
    expect(
      unknownChapter.error.fieldErrors['member-x.json[0].chapterId'],
    ).toBeTruthy()
    const unknownTag = aggregateExercises(
      [
        {
          file: 'member-x.json',
          items: [{ ...base, id: 'ex-x-2', tagIds: ['tag-missing'] }],
        },
      ],
      catalog,
    )
    expect(unknownTag.ok).toBe(false)
    const choice = aggregateExercises(
      [
        {
          file: 'member-x.json',
          items: [{ ...base, id: 'ex-x-3', type: 'choice' }],
        },
      ],
      catalog,
    )
    expect(choice.ok).toBe(false)
  })
})
