import { compareIds, difficulties, languages, validId } from './reviewRules.js'

export const practiceRatings = ['needs_work', 'partial', 'understood']
const text = (value, max, required = false) =>
  typeof value === 'string' &&
  Array.from(value).length <= max &&
  (!required || !!value.trim())

export function validExercise(e, catalog) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return false
  if (
    ['type', 'options', 'correctOptionId'].some((key) => Object.hasOwn(e, key))
  )
    return false
  if (
    !validId(e.id) ||
    !text(e.title, 100, true) ||
    !text(e.description, 10000, true) ||
    !text(e.referenceCode, 20000, true) ||
    !text(e.sampleInput, 10000) ||
    !text(e.sampleOutput, 10000) ||
    !text(e.explanation, 5000) ||
    !text(e.sourceRef, 2000, true) ||
    !languages.includes(e.language) ||
    !difficulties.includes(e.difficulty) ||
    !['local', 'ai'].includes(e.sourceType) ||
    typeof e.verified !== 'boolean' ||
    (e.sourceType === 'ai' && e.verified !== false) ||
    !Array.isArray(e.tagIds) ||
    !e.tagIds.length ||
    e.tagIds.length > 10 ||
    e.tagIds.some((id) => !validId(id)) ||
    new Set(e.tagIds).size !== e.tagIds.length ||
    !(e.chapterId === null || validId(e.chapterId)) ||
    !text(e.createdAt, 40, true) ||
    !Number.isFinite(Date.parse(e.createdAt))
  )
    return false
  if (
    catalog &&
    (e.tagIds.some((id) => !catalog.tags.some((tag) => tag.id === id)) ||
      (e.chapterId !== null &&
        !catalog.chapters.some((chapter) => chapter.id === e.chapterId)))
  )
    return false
  return true
}

export function filterExercises(exercises, filter) {
  const query = (filter.q ?? '').trim().toLocaleLowerCase()
  const tags = filter.tagIds ?? []
  return exercises
    .filter((e) => validExercise(e))
    .filter(
      (e) =>
        filter.mode !== 'chapter' ||
        !filter.chapterId ||
        e.chapterId === filter.chapterId,
    )
    .filter(
      (e) =>
        filter.mode !== 'tag' ||
        !tags.length ||
        tags.some((id) => e.tagIds.includes(id)),
    )
    .filter((e) => !query || e.title.toLocaleLowerCase().includes(query))
    .sort(
      (a, b) =>
        (filter.sort === 'title-asc'
          ? a.title.localeCompare(b.title, 'zh-CN')
          : compareIds(b.createdAt, a.createdAt)) || compareIds(a.id, b.id),
    )
}
