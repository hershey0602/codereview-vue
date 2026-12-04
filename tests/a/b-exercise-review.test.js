import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import exercises from '../../src/data/exercises/member-b.json'

// Development-only cross-check of the three checked-in B reference solutions.
// Production never evaluates a student's code.
function reference(id, name) {
  const exercise = exercises.find((item) => item.id === id)
  return runInNewContext(
    `${exercise.referenceCode}\n${name}`,
    {},
    { timeout: 1000 },
  )
}
function* arrays(alphabet, maxLength, prefix = []) {
  yield prefix
  if (prefix.length < maxLength)
    for (const value of alphabet)
      yield* arrays(alphabet, maxLength, [...prefix, value])
}

describe('A assisted cross-review of B exercise reference solutions', () => {
  it('checks integer root by exact BigInt square bounds including safe integer extremes', () => {
    const solve = reference('ex-b-integer-root', 'integerRoot')
    const cases = [
      ...Array.from({ length: 2001 }, (_, i) => i),
      26,
      Number.MAX_SAFE_INTEGER,
      Number.MAX_SAFE_INTEGER - 1,
      94906265 ** 2,
      94906265 ** 2 - 1,
    ]
    for (const n of cases) {
      const result = solve(n)
      expect(Number.isSafeInteger(result)).toBe(true)
      expect(BigInt(result) ** 2n <= BigInt(n)).toBe(true)
      expect(BigInt(result + 1) ** 2n > BigInt(n)).toBe(true)
    }
  })

  it('checks the first over-budget batch against a linear prefix oracle', () => {
    const solve = reference('ex-b-first-failing-batch', 'firstOverBudget')
    for (const costs of arrays([0, 1, 2, 3], 5)) {
      const total = costs.reduce((sum, value) => sum + value, 0)
      for (let budget = 0; budget <= total + 2; budget++) {
        let sum = 0
        const expected = costs.findIndex((cost) => {
          sum += cost
          return sum > budget
        })
        expect(solve(costs, budget)).toBe(expected)
      }
    }
  })

  it('checks the next strictly cooler position against an independent quadratic oracle', () => {
    const solve = reference('ex-b-next-cooler-slot', 'nextCooler')
    for (const readings of arrays([-1, 0, 1], 7)) {
      const expected = readings.map((value, i) => {
        const next = readings.findIndex((other, j) => j > i && other < value)
        return next === -1 ? 0 : next - i
      })
      expect(Array.from(solve(readings))).toEqual(expected)
    }
  })
})
