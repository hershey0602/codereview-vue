import { fail, ok, validCode, validId } from '../reviewRules.js'
import { practiceRatings, validExercise } from '../practiceRules.js'

const equalSnapshot = (a, b) => {
  const keys = [
    'id',
    'title',
    'chapterId',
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
  ]
  return (
    keys.every((key) => a[key] === b[key]) &&
    a.tagIds.length === b.tagIds.length &&
    a.tagIds.every((id, index) => id === b.tagIds[index])
  )
}
export const practiceCommands = {
  'practice.submit': (draft, payload, context) => {
    if (
      !payload ||
      !['attemptId', 'sessionId', 'commandId'].every((key) =>
        validId(payload[key]),
      ) ||
      !validCode(payload.submittedCode) ||
      !practiceRatings.includes(payload.selfRating) ||
      !(
        payload.sourceQuestionId === null || validId(payload.sourceQuestionId)
      ) ||
      !validExercise(payload.exerciseSnapshot)
    )
      return fail('VALIDATION_ERROR', '训练代码、状态或题目快照无效')
    const old = draft.practiceLogs.find(
      (log) => log.attemptId === payload.attemptId,
    )
    if (old)
      return old.sessionId === payload.sessionId &&
        old.sourceQuestionId === payload.sourceQuestionId &&
        old.submittedCode === payload.submittedCode &&
        old.selfRating === payload.selfRating &&
        equalSnapshot(old.exerciseSnapshot, payload.exerciseSnapshot)
        ? ok({ data: old, changedIds: [] })
        : fail('DUPLICATE_SUBMISSION', '本次训练已提交，重新训练会产生新记录')
    if (!validExercise(payload.exerciseSnapshot, draft))
      return fail('VALIDATION_ERROR', '训练题的标签或章节已失效')
    if (
      payload.sourceQuestionId &&
      !draft.questions.some((q) => q.id === payload.sourceQuestionId)
    )
      return fail('NOT_FOUND', '来源错题不存在或已删除，请返回查找重新开始')
    const exercise = structuredClone(payload.exerciseSnapshot)
    const chapter = draft.chapters.find((c) => c.id === exercise.chapterId)
    const log = {
      id: context.nextId(),
      attemptId: payload.attemptId,
      sessionId: payload.sessionId,
      exerciseId: exercise.id,
      sourceQuestionId: payload.sourceQuestionId,
      submittedCode: payload.submittedCode,
      selfRating: payload.selfRating,
      isCorrect: null,
      answeredAt: context.now,
      tagIdsSnapshot: [...exercise.tagIds],
      chapterIdSnapshot: exercise.chapterId,
      courseIdSnapshot: chapter?.courseId ?? null,
      exerciseSnapshot: exercise,
    }
    draft.practiceLogs.push(log)
    return ok({ data: log, changedIds: [log.id] })
  },
}
