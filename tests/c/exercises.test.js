import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import exercises from '../../src/data/exercises/member-c.json'
import catalog from '../../src/data/courseCatalog.json'
import { validExercise } from '../../src/domain/practiceRules.js'

// Execute only our checked-in reference implementations, never user-supplied answers.
const run = (index, name, args) => {
  const code = `${exercises[index].referenceCode}\nJSON.stringify(${name}(...args))`
  return JSON.parse(runInNewContext(code, { args }, { timeout: 1000 }))
}
describe('C authored programming exercise drafts (human review pending)', () => {
  it('provides three unique schema4 exercises with existing IDs and truthful verification state', () => {
    expect(exercises).toHaveLength(3)
    expect(new Set(exercises.map((e) => e.id)).size).toBe(3)
    for (const exercise of exercises) {
      expect(validExercise(exercise, catalog)).toBe(true)
      expect(exercise.verified).toBe(false)
    }
  })
  it('checks upper-bound references against a linear oracle across empty/repeated/boundary values', () => {
    for (const nums of [[], [1], [2, 2, 2], [-3, 0, 0, 1, 5]]) {
      for (const target of [-4, -3, 0, 1, 2, 5, 6]) {
        expect(run(0, 'countAtMost', [nums, target])).toBe(
          nums.filter((n) => n <= target).length,
        )
      }
    }
  })
  it('checks monotonic-stack references against a quadratic oracle', () => {
    for (const nums of [
      [],
      [1],
      [3, 3, 2, 5, 4],
      [5, 4, 3, 2],
      [1, 2, 3, 4],
      [0, -1, -1, 2],
    ]) {
      const expected = nums.map((value, i) => {
        const offset = nums.slice(i + 1).findIndex((n) => n > value)
        return offset < 0 ? 0 : offset + 1
      })
      expect(run(1, 'nextGreaterDistance', [nums])).toEqual(expected)
    }
  })
  it.each([
    ['', ''],
    ['a', 'a'],
    ['abbaca', 'ca'],
    ['abba', ''],
    ['aaaa', ''],
    ['abc', 'abc'],
  ])('checks adjacent cancellation %s', (input, expected) => {
    expect(run(2, 'cancelAdjacent', [input])).toBe(expected)
  })
})
