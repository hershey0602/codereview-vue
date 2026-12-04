import { addCalendarDays } from './dates.js'

export const reviewRatings = ['forgot', 'uncertain', 'mastered']
export const languages = ['javascript', 'python', 'java', 'cpp', 'other']
export const difficulties = ['easy', 'medium', 'hard']
export const ok = (value) => ({ ok: true, value })
export const fail = (code, message, fieldErrors, retryable = false) => ({
  ok: false,
  error: { code, message, retryable, ...(fieldErrors ? { fieldErrors } : {}) },
})
export const validId = (value) =>
  typeof value === 'string' && value.trim().length > 0
export const validCode = (value) =>
  typeof value === 'string' &&
  value.trim().length > 0 &&
  Array.from(value).length <= 20000
export const compareIds = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

export function schedule(rating, today) {
  if (!reviewRatings.includes(rating))
    throw new RangeError('Invalid ReviewRating')
  if (rating === 'mastered')
    return { mastery: 'mastered', nextReviewDate: null }
  return {
    mastery: rating === 'forgot' ? 'weak' : 'learning',
    nextReviewDate: addCalendarDays(today, rating === 'forgot' ? 1 : 3),
  }
}

export function buildQueue(db, start, today) {
  if (!['due', 'free', 'single'].includes(start?.mode)) return []
  if (start.mode === 'single')
    return db.questions.some((q) => q.id === start.questionId)
      ? [start.questionId]
      : []
  const chapters = new Set(
    db.chapters
      .filter((c) => !start.courseId || c.courseId === start.courseId)
      .map((c) => c.id),
  )
  const questions = db.questions
    .filter((q) => !start.courseId || chapters.has(q.chapterId))
    .filter(
      (q) =>
        start.mode === 'free' ||
        (q.mastery !== 'mastered' &&
          q.nextReviewDate !== null &&
          q.nextReviewDate <= today),
    )
    .sort(
      (a, b) =>
        (a.nextReviewDate === null) - (b.nextReviewDate === null) ||
        compareIds(a.nextReviewDate ?? '', b.nextReviewDate ?? '') ||
        compareIds(a.createdAt, b.createdAt) ||
        compareIds(a.id, b.id),
    )
  return (start.mode === 'free' ? questions.slice(0, 20) : questions).map(
    (q) => q.id,
  )
}
