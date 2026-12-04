import { defineStore } from 'pinia'
import { computed, ref, watch, toRaw } from 'vue'
import { useWorkspaceStore } from './workspace.js'
import { localDay } from '../domain/dates.js'
import {
  buildQueue,
  fail,
  ok,
  reviewRatings,
  validCode,
} from '../domain/reviewRules.js'

export const useReviewStore = defineStore('review', () => {
  const workspace = useWorkspaceStore()
  const session = ref(null)
  const results = ref([])
  const error = ref(null)
  let intent = null
  let pendingPromise = null
  function today() {
    return localDay(new Date())
  }
  const dueQueue = computed(() => {
    try {
      const ids = buildQueue(workspace.db, { mode: 'due' }, today())
      return ids.map((id) => workspace.db.questions.find((q) => q.id === id))
    } catch {
      return []
    }
  })
  const dueToday = computed(() => {
    try {
      return dueQueue.value.filter((q) => q.nextReviewDate === today())
    } catch {
      return []
    }
  })
  const overdue = computed(() => {
    try {
      return dueQueue.value.filter((q) => q.nextReviewDate < today())
    } catch {
      return []
    }
  })
  const currentQuestion = computed(
    () =>
      workspace.db.questions.find(
        (q) => q.id === session.value?.questionIds[session.value.index],
      ) ?? null,
  )
  const progress = computed(() => ({
    completed: session.value?.completedLogIds.length ?? 0,
    total: session.value
      ? session.value.questionIds.length - session.value.skippedIds.length
      : 0,
    index: session.value?.index ?? 0,
  }))
  function resetAnswer() {
    if (!session.value) return
    Object.assign(session.value, {
      answerCode: '',
      revealed: false,
      rating: null,
      pending: false,
    })
    intent = null
  }
  function skipDeleted() {
    const s = session.value
    if (!s || s.pending) return
    while (
      s.index < s.questionIds.length &&
      !workspace.db.questions.some((q) => q.id === s.questionIds[s.index])
    ) {
      s.skippedIds.push(s.questionIds[s.index++])
      resetAnswer()
      error.value = {
        code: 'NOT_FOUND',
        message: '排队题目已删除，已跳过',
        retryable: false,
      }
    }
  }
  watch(() => workspace.db.questions.map((q) => q.id), skipDeleted, {
    flush: 'sync',
  })
  function startSession(start) {
    if (session.value?.pending || session.value?.answerCode)
      return fail('VALIDATION_ERROR', '请先结束当前复习再开始')
    if (!workspace.ready || workspace.initializationError)
      return fail(
        'INTERNAL_ERROR',
        workspace.initializationError?.message ?? '数据尚未就绪',
      )
    if (
      !['due', 'free', 'single'].includes(start?.mode) ||
      (start.courseId &&
        !workspace.db.courses.some((c) => c.id === start.courseId))
    )
      return fail('VALIDATION_ERROR', '复习模式或课程无效')
    let questionIds
    try {
      questionIds = buildQueue(
        workspace.db,
        start,
        start.mode === 'due' ? today() : '',
      )
    } catch {
      return fail('INTERNAL_ERROR', '公共日期服务尚未接入，请联系数据模块')
    }
    if (!questionIds.length)
      return fail(
        'NOT_FOUND',
        start.mode === 'single'
          ? '题目不存在或已删除'
          : '当前没有符合条件的复习题目',
      )
    session.value = {
      id: crypto.randomUUID(),
      mode: start.mode,
      questionIds,
      index: 0,
      answerCode: '',
      revealed: false,
      rating: null,
      pending: false,
      completedLogIds: [],
      skippedIds: [],
    }
    results.value = []
    error.value = null
    intent = null
    return ok(session.value)
  }
  function edit() {
    if (!session.value || !currentQuestion.value)
      return fail('NOT_FOUND', '没有正在作答的题目')
    if (session.value.pending)
      return fail('VALIDATION_ERROR', '正在保存，请稍候')
    return ok()
  }
  function setAnswerCode(code) {
    const state = edit()
    if (!state.ok) return state
    if (typeof code !== 'string' || Array.from(code).length > 20000)
      return fail('VALIDATION_ERROR', '代码最多 20000 字')
    session.value.answerCode = code
    return ok()
  }
  function reveal() {
    const state = edit()
    if (!state.ok) return state
    if (!validCode(session.value.answerCode))
      return fail('VALIDATION_ERROR', '请先编写代码', {
        answerCode: '请输入代码',
      })
    session.value.revealed = true
    return ok()
  }
  function selectRating(rating) {
    const state = edit()
    if (!state.ok) return state
    if (!session.value.revealed || !reviewRatings.includes(rating))
      return fail('VALIDATION_ERROR', '请先查看参考实现再选择状态')
    session.value.rating = rating
    return ok()
  }
  function submitStatus() {
    if (pendingPromise) return pendingPromise
    const state = edit()
    if (!state.ok) return Promise.resolve(state)
    const s = session.value
    if (
      !validCode(s.answerCode) ||
      !s.revealed ||
      !reviewRatings.includes(s.rating)
    )
      return Promise.resolve(
        fail('VALIDATION_ERROR', '请编写代码、查看参考实现并选择状态'),
      )
    const payload = {
      sessionId: s.id,
      questionId: currentQuestion.value.id,
      answerCode: s.answerCode,
      rating: s.rating,
      commandId: intent?.commandId ?? crypto.randomUUID(),
    }
    if (
      intent &&
      (intent.answerCode !== payload.answerCode ||
        intent.rating !== payload.rating)
    )
      return Promise.resolve(
        fail(
          'DUPLICATE_SUBMISSION',
          '重试请保持原代码和状态；如需修改，请退出并重新开始',
        ),
      )
    intent = payload
    s.pending = true
    error.value = null
    const epoch = workspace.importEpoch
    pendingPromise = (async () => {
      try {
        const result = await workspace.execute('review.submit', payload, {
          expectedRevision: workspace.revision,
        })
        if (session.value !== s || workspace.importEpoch !== epoch)
          return fail('REQUEST_CANCELLED', '会话已重置')
        if (!result.ok) {
          error.value = result.error
          return result
        }
        s.completedLogIds.push(result.value.data.id)
        results.value.push(structuredClone(toRaw(result.value.data)))
        s.index++
        resetAnswer()
        skipDeleted()
        return result
      } catch {
        const result = fail(
          'INTERNAL_ERROR',
          '保存未完成，请保留答案并重试',
          undefined,
          true,
        )
        error.value = result.error
        return result
      } finally {
        s.pending = false
        pendingPromise = null
      }
    })()
    return pendingPromise
  }
  function exitSession() {
    if (session.value?.pending) return
    session.value = null
    results.value = []
    intent = null
    error.value = null
  }
  watch(
    () => workspace.importEpoch,
    () => {
      session.value = null
      results.value = []
      intent = null
      error.value = {
        code: 'REQUEST_CANCELLED',
        message: '备份已恢复，复习会话已清空',
        retryable: false,
      }
    },
    { flush: 'sync' },
  )
  return {
    session,
    results,
    error,
    currentQuestion,
    progress,
    dueToday,
    overdue,
    dueQueue,
    startSession,
    setAnswerCode,
    reveal,
    selectRating,
    submitStatus,
    exitSession,
  }
})
