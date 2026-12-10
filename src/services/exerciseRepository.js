// Owner D. Aggregates four independent member files into one checked collection.
import catalog from '../data/courseCatalog.json'
import memberA from '../data/exercises/member-a.json'
import memberB from '../data/exercises/member-b.json'
import memberC from '../data/exercises/member-c.json'
import memberD from '../data/exercises/member-d.json'
import { ERROR_CODES } from '../domain/constants.js'
import { fail, ok, validateExercise } from '../domain/validation.js'

/**
 * Pure aggregator; `sources` can be replaced by tests with in-memory fixtures.
 * @param {{file:string;items:unknown[]}[]} sources
 * @param {{chapters:unknown[];tags:unknown[]}} references
 */
export function aggregateExercises(sources, references) {
  const result = [],
    ids = new Map()
  for (const source of sources) {
    if (!Array.isArray(source.items))
      return fail(ERROR_CODES.VALIDATION_ERROR, `${source.file} 不是题目数组`)
    for (const [index, item] of source.items.entries()) {
      const checked = validateExercise(item, {
        catalog: references,
        path: `${source.file}[${index}]`,
      })
      if (!checked.ok) return checked
      const id = checked.value.id
      if (ids.has(id))
        return fail(
          ERROR_CODES.VALIDATION_ERROR,
          `训练题 ID 重复：${id}（${ids.get(id)} 与 ${source.file}[${index}]）`,
        )
      ids.set(id, `${source.file}[${index}]`)
      result.push(checked.value)
    }
  }
  return ok(result)
}

/** @returns {Promise<import('../domain/contracts').Result<import('../domain/contracts').Exercise[]>>} */
export function loadBuiltinSeed() {
  const exercises = aggregateExercises(
    [
      { file: 'member-a.json', items: memberA },
      { file: 'member-b.json', items: memberB },
      { file: 'member-c.json', items: memberC },
      { file: 'member-d.json', items: memberD },
    ],
    catalog,
  )
  return exercises.ok
    ? ok({ ...structuredClone(catalog), exercises: exercises.value })
    : exercises
}

export async function loadLocal() {
  return aggregateExercises(
    [
      { file: 'member-a.json', items: memberA },
      { file: 'member-b.json', items: memberB },
      { file: 'member-c.json', items: memberC },
      { file: 'member-d.json', items: memberD },
    ],
    catalog,
  )
}
