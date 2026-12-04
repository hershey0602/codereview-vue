import {
  fail,
  ok,
  reviewRatings,
  schedule,
  validCode,
  validId,
} from '../reviewRules.js'

export const reviewCommands = {
  'review.submit': (draft, payload, context) => {
    if (
      !payload ||
      !['sessionId', 'questionId', 'commandId'].every((key) =>
        validId(payload[key]),
      ) ||
      !reviewRatings.includes(payload.rating) ||
      !validCode(payload.answerCode)
    )
      return fail('VALIDATION_ERROR', '请输入代码并选择复习状态')
    const old = draft.reviewLogs.find(
      (log) =>
        log.sessionId === payload.sessionId &&
        log.questionId === payload.questionId,
    )
    if (old)
      return old.rating === payload.rating &&
        old.answerCode === payload.answerCode
        ? ok({ data: old, changedIds: [] })
        : fail('DUPLICATE_SUBMISSION', '这道题已提交，不能用同一会话覆盖历史')
    const question = draft.questions.find((q) => q.id === payload.questionId)
    if (!question) return fail('NOT_FOUND', '题目不存在或已删除')
    const chapter = draft.chapters.find((c) => c.id === question.chapterId)
    if (!chapter || !draft.courses.some((c) => c.id === chapter.courseId))
      return fail('VALIDATION_ERROR', '题目所属章节或课程已失效')
    const next = schedule(payload.rating, context.today)
    const log = {
      id: context.nextId(),
      sessionId: payload.sessionId,
      questionId: question.id,
      reviewedAt: context.now,
      rating: payload.rating,
      answerCode: payload.answerCode,
      nextReviewDate: next.nextReviewDate,
      tagIdsSnapshot: [...question.tagIds],
      chapterIdSnapshot: chapter.id,
      courseIdSnapshot: chapter.courseId,
      questionTitleSnapshot: question.title,
    }
    Object.assign(question, next, { updatedAt: context.now })
    draft.reviewLogs.push(log)
    return ok({ data: log, changedIds: [question.id, log.id] })
  },
}
