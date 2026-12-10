// Owner D. Pure metrics: one set of denominators, no second source of truth.
import { MASTERY, PRACTICE_RATINGS } from './constants.js'
import { addCalendarDays, compareDay, dayFromStamp, dayRange } from './dates.js'

function rangeStart(db, filter, today) {
  if (filter.range === '7d') return addCalendarDays(today, -6)
  if (filter.range === '30d') return addCalendarDays(today, -29)
  const days = [
    ...db.reviewLogs.map((log) => dayFromStamp(log.reviewedAt)),
    ...db.practiceLogs.map((log) => dayFromStamp(log.answeredAt)),
  ].filter((day) => compareDay(day, today) <= 0)
  return days.length
    ? days.reduce((min, day) => (day < min ? day : min))
    : today
}

function inPeriod(day, start, today) {
  return compareDay(day, start) >= 0 && compareDay(day, today) <= 0
}

function courseOfQuestion(question, chapters) {
  return chapters.get(question.chapterId)?.courseId ?? null
}

/**
 * @param {import('./contracts').Database} db
 * @param {import('./contracts').AnalysisFilter} filter
 * @param {string} today local Day, injected by the caller
 * @returns {import('./contracts').Metrics}
 */
export function calculateMetrics(db, filter, today) {
  if (typeof today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(today))
    throw new TypeError('calculateMetrics 需要注入合法 today')
  const courseId = filter?.courseId ?? null,
    range = filter?.range ?? '30d'
  const chapters = new Map(db.chapters.map((chapter) => [chapter.id, chapter]))
  const questions = db.questions.filter(
    (question) =>
      !courseId || courseOfQuestion(question, chapters) === courseId,
  )
  const start = rangeStart(db, { courseId, range }, today)
  const reviewLogs = db.reviewLogs.filter(
    (log) =>
      (!courseId || log.courseIdSnapshot === courseId) &&
      inPeriod(dayFromStamp(log.reviewedAt), start, today),
  )
  const practiceLogs = db.practiceLogs.filter(
    (log) =>
      (!courseId || log.courseIdSnapshot === courseId) &&
      inPeriod(dayFromStamp(log.answeredAt), start, today),
  )
  const dueToday = questions.filter(
    (question) =>
      question.mastery !== 'mastered' && question.nextReviewDate === today,
  ).length
  const overdue = questions.filter(
    (question) =>
      question.mastery !== 'mastered' &&
      question.nextReviewDate !== null &&
      compareDay(question.nextReviewDate, today) < 0,
  ).length
  const masteryDistribution = Object.fromEntries(MASTERY.map((key) => [key, 0]))
  for (const question of questions) masteryDistribution[question.mastery] += 1
  const tagDistribution = db.tags
    .map((tag) => ({
      tagId: tag.id,
      count: questions.filter((question) => question.tagIds.includes(tag.id))
        .length,
    }))
    .sort((a, b) => b.count - a.count || a.tagId.localeCompare(b.tagId))
  const ratingDistribution = Object.fromEntries(
    PRACTICE_RATINGS.map((key) => [key, 0]),
  )
  const attemptIds = new Set()
  for (const log of practiceLogs) {
    ratingDistribution[log.selfRating] += 1
    attemptIds.add(log.attemptId)
  }
  const understood = ratingDistribution.understood
  const ratedTotal = PRACTICE_RATINGS.reduce(
    (sum, key) => sum + ratingDistribution[key],
    0,
  )
  const days = dayRange(start, today)
  const reviewByDay = new Map(days.map((day) => [day, 0]))
  const practiceByDay = new Map(days.map((day) => [day, 0]))
  for (const log of reviewLogs) {
    const day = dayFromStamp(log.reviewedAt)
    if (reviewByDay.has(day)) reviewByDay.set(day, reviewByDay.get(day) + 1)
  }
  for (const log of practiceLogs) {
    const day = dayFromStamp(log.answeredAt)
    if (practiceByDay.has(day))
      practiceByDay.set(day, practiceByDay.get(day) + 1)
  }
  const dailyReview = days.map((day) => ({ day, count: reviewByDay.get(day) }))
  const dailyPractice = days.map((day) => ({
    day,
    count: practiceByDay.get(day),
  }))
  const activity = days.map((day) => ({
    day,
    count: reviewByDay.get(day) + practiceByDay.get(day),
  }))
  const samplesByTag = new Map()
  for (const log of practiceLogs)
    for (const tagId of log.tagIdsSnapshot) {
      if (!samplesByTag.has(tagId)) samplesByTag.set(tagId, [])
      samplesByTag.get(tagId).push(log)
    }
  const weakTags = [...samplesByTag.entries()]
    .map(([tagId, logs]) => {
      const recent = [...logs]
        .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))
        .slice(0, 5)
      const understoodCount = recent.filter(
        (log) => log.selfRating === 'understood',
      ).length
      return {
        tagId,
        sampleCount: recent.length,
        understoodCount,
        rate: recent.length ? understoodCount / recent.length : null,
      }
    })
    .filter((item) => item.sampleCount >= 3)
    .sort(
      (a, b) =>
        a.rate - b.rate ||
        b.sampleCount - a.sampleCount ||
        a.tagId.localeCompare(b.tagId),
    )
  return {
    questionTotal: questions.length,
    dueToday,
    overdue,
    reviewCount: reviewLogs.length,
    practiceCount: attemptIds.size,
    practiceUnderstoodRate: ratedTotal ? understood / ratedTotal : null,
    masteryDistribution,
    tagDistribution,
    practiceRatingDistribution: ratingDistribution,
    dailyReview,
    dailyPractice,
    activity,
    weakTags,
  }
}
