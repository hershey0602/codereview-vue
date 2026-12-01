import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
const exercises = JSON.parse(
  readFileSync('src/data/exercises/member-a.json', 'utf8'),
)
const fixture = JSON.parse(
  readFileSync('team/07_冻结接口与联调/fixture.schema4.json', 'utf8'),
)
// Only repository-authored reference solutions run offline here. The app never executes code.
function solution(id, name) {
  return runInNewContext(
    `${exercises.find((item) => item.id === id).referenceCode}\n${name}`,
    {},
    { timeout: 1000 },
  )
}
describe('A exercise drafts awaiting D cross-review', () => {
  it('contains three unique schema4 programming exercises using shared catalog IDs', () => {
    expect(exercises).toHaveLength(3)
    expect(new Set(exercises.map((item) => item.id)).size).toBe(3)
    for (const item of exercises) {
      expect(Object.keys(item).sort()).toEqual(
        [
          'id',
          'title',
          'chapterId',
          'tagIds',
          'language',
          'difficulty',
          'description',
          'sampleInput',
          'sampleOutput',
          'referenceCode',
          'explanation',
          'sourceType',
          'sourceRef',
          'verified',
          'createdAt',
        ].sort(),
      )
      expect(fixture.chapters.some((ch) => ch.id === item.chapterId)).toBe(true)
      expect(
        item.tagIds.every((id) => fixture.tags.some((tag) => tag.id === id)),
      ).toBe(true)
      expect(item.sourceType).toBe('local')
      expect(item.verified).toBe(false)
      expect(item.sourceRef).toContain('Codex')
    }
  })
  it('checks upper bound against a linear oracle including duplicates and empty input', () => {
    const fn = solution('ex-a-upper-bound', 'upperBound')
    for (let size = 0; size <= 30; size++) {
      const nums = Array.from({ length: size }, (_, i) => Math.floor(i / 3) - 4)
      for (let target = -6; target <= 10; target++) {
        const index = nums.findIndex((value) => value > target)
        expect(fn(nums, target)).toBe(index < 0 ? nums.length : index)
      }
    }
  })
  it('checks repeated minimums, empty pop, negatives and all min observations', () => {
    const fn = solution('ex-a-min-stack', 'stackMinimums'),
      operations = [['min'], ['pop']],
      stack = [],
      expected = []
    for (let i = 0; i < 100; i++)
      operations.push(
        i % 4 === 0 ? ['pop'] : i % 3 === 0 ? ['min'] : ['push', (i % 7) - 4],
      )
    operations.push(['push', -9], ['push', -9], ['pop'], ['min'])
    for (const [kind, value] of operations) {
      if (kind === 'push') stack.push(value)
      else if (kind === 'pop') stack.pop()
      else expected.push(stack.length ? Math.min(...stack) : null)
    }
    expect(Array.from(fn(operations))).toEqual(expected)
  })
  it('checks monotonic stack distances against a quadratic oracle', () => {
    const fn = solution('ex-a-next-greater-distance', 'nextGreaterDistances')
    for (let size = 0; size <= 30; size++) {
      const nums = Array.from(
        { length: size },
        (_, i) => ((i * 13 + size) % 9) - 4,
      )
      const expected = nums.map((value, i) => {
        const next = nums.findIndex((other, j) => j > i && other > value)
        return next < 0 ? 0 : next - i
      })
      expect(Array.from(fn(nums))).toEqual(expected)
    }
  })
})
