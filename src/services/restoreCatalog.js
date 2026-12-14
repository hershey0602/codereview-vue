import { deepClone, validateDatabase } from '../domain/validation.js'

// Attach the built-in bank using new IDs where a backup already owns an ID.
// Existing records and historical snapshots are never rewritten.
export function restoreCatalog(database, seed) {
  const result = deepClone(database)
  const ids = new Set()
  for (const kind of [
    'courses',
    'chapters',
    'tags',
    'questions',
    'reviewLogs',
    'exercises',
    'practiceLogs',
  ]) {
    for (const item of result[kind]) {
      ids.add(item.id)
      for (const image of item.images ?? []) ids.add(image.id)
    }
  }
  function unique(id) {
    let candidate = id
    let number = 1
    while (ids.has(candidate)) candidate = `builtin-${number++}-${id}`
    ids.add(candidate)
    return candidate
  }
  const maps = { courses: new Map(), chapters: new Map(), tags: new Map() }
  const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()
  for (const kind of ['courses', 'chapters', 'tags']) {
    for (const item of seed[kind]) {
      const parent =
        kind === 'chapters' ? maps.courses.get(item.courseId) : null
      const match = result[kind].find(
        (existing) =>
          sameName(existing.name, item.name) &&
          (kind !== 'chapters' || existing.courseId === parent),
      )
      if (match) {
        maps[kind].set(item.id, match.id)
      } else {
        const id = unique(item.id)
        result[kind].push({
          ...deepClone(item),
          id,
          ...(kind === 'chapters' ? { courseId: parent } : {}),
        })
        maps[kind].set(item.id, id)
      }
    }
  }
  const remapped = seed.exercises.map((exercise) => ({
    ...deepClone(exercise),
    id: unique(exercise.id),
    chapterId: maps.chapters.get(exercise.chapterId),
    tagIds: exercise.tagIds.map((id) => maps.tags.get(id)),
  }))
  result.exercises.push(...remapped)
  return validateDatabase(result)
}
