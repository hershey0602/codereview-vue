import { defineStore } from 'pinia'
import { computed, ref, watch, toRaw } from 'vue'
import { useWorkspaceStore } from './workspace.js'
import {
  filterExercises,
  practiceRatings,
  validExercise,
} from '../domain/practiceRules.js'
import { fail, ok, validCode } from '../domain/reviewRules.js'
import { loadLocal } from '../services/exerciseRepository.js'
import catalog from '../data/courseCatalog.json'

export const usePracticeStore = defineStore('practice', () => {
  const workspace = useWorkspaceStore()
  const attempt = ref(null),
    currentExercise = ref(null),
    result = ref(null),
    error = ref(null)
  const localExercises = ref([]),
    generatedExercises = ref([]),
    loading = ref(false)
  let intent = null,
    pendingPromise = null,
    loadPromise = null
  const exercises = computed(() => {
    const map = new Map(
      [...localExercises.value, ...workspace.db.exercises].map((e) => [
        e.id,
        e,
      ]),
    )
    // Refresh corrected built-in content while retaining stored user exercises.
    for (const exercise of localExercises.value) {
      if (['ex-d-count-target', 'ex-d-longest-window'].includes(exercise.id))
        map.set(exercise.id, exercise)
    }
    return [...map.values()]
  })
  function findExercises(filter) {
    return filterExercises(exercises.value, filter)
  }
  async function loadExercises() {
    if (loadPromise) return loadPromise
    loading.value = true
    const epoch = workspace.importEpoch
    loadPromise = (async () => {
      try {
        const response = await loadLocal()
        if (epoch !== workspace.importEpoch)
          return fail('REQUEST_CANCELLED', '题库加载已取消')
        if (response.ok) {
          if (!Array.isArray(response.value)) {
            const invalid = fail('VALIDATION_ERROR', '题库数据或引用无效')
            error.value = invalid.error
            return invalid
          }
          const valid = response.value.filter((e) => {
            if (!validExercise(e, workspace.db)) return false
            if (
              workspace.db.exercises.some(
                (stored) =>
                  stored.id !== e.id &&
                  stored.title === e.title &&
                  stored.sourceRef === e.sourceRef,
              )
            )
              return false
            const expectedChapter = catalog.chapters.find(
              (c) => c.id === e.chapterId,
            )
            if (!expectedChapter) return true
            const actualChapter = workspace.db.chapters.find(
              (c) => c.id === e.chapterId,
            )
            const expectedCourse = catalog.courses.find(
              (c) => c.id === expectedChapter?.courseId,
            )
            const actualCourse = workspace.db.courses.find(
              (c) => c.id === actualChapter?.courseId,
            )
            return (
              actualChapter?.name === expectedChapter?.name &&
              actualCourse?.name === expectedCourse?.name &&
              e.tagIds.every(
                (id) =>
                  workspace.db.tags.find((t) => t.id === id)?.name ===
                  catalog.tags.find((t) => t.id === id)?.name,
              )
            )
          })
          if (
            valid.length !== response.value.length &&
            workspace.db.exercises.length === 0
          ) {
            const invalid = fail('VALIDATION_ERROR', '题库数据或引用无效')
            error.value = invalid.error
            return invalid
          }
          localExercises.value = valid
          error.value = null
        } else error.value = response.error
        return response
      } catch {
        const response = fail(
          'INTERNAL_ERROR',
          '题库暂时无法读取',
          undefined,
          true,
        )
        error.value = response.error
        return response
      } finally {
        loading.value = false
        loadPromise = null
      }
    })()
    return loadPromise
  }
  function startAttempt(input) {
    if (
      attempt.value?.pending ||
      (attempt.value?.code && !attempt.value.submittedLogId)
    )
      return fail('VALIDATION_ERROR', '请先结束当前训练')
    if (!workspace.ready || workspace.initializationError)
      return fail(
        'INTERNAL_ERROR',
        workspace.initializationError?.message ?? '数据尚未就绪',
      )
    const exercise = [...exercises.value, ...generatedExercises.value].find(
      (e) => e.id === input?.exerciseId,
    )
    if (!exercise || !validExercise(exercise, workspace.db))
      return fail('NOT_FOUND', '训练题不存在或引用已失效')
    if (
      input.sourceQuestionId &&
      !workspace.db.questions.some((q) => q.id === input.sourceQuestionId)
    )
      return fail('NOT_FOUND', '来源错题不存在或已删除')
    currentExercise.value = structuredClone(toRaw(exercise))
    attempt.value = {
      sessionId: crypto.randomUUID(),
      attemptId: crypto.randomUUID(),
      exerciseId: exercise.id,
      sourceQuestionId: input.sourceQuestionId ?? null,
      code: '',
      revealed: false,
      selfRating: null,
      pending: false,
      submittedLogId: null,
    }
    result.value = null
    error.value = null
    intent = null
    return ok(attempt.value)
  }
  function editable() {
    if (!attempt.value) return fail('NOT_FOUND', '没有正在进行的训练')
    if (attempt.value.pending || attempt.value.submittedLogId)
      return fail('DUPLICATE_SUBMISSION', '本次训练已锁定')
    return ok()
  }
  function setCode(code) {
    const state = editable()
    if (!state.ok) return state
    if (typeof code !== 'string' || Array.from(code).length > 20000)
      return fail('VALIDATION_ERROR', '代码最多 20000 字')
    attempt.value.code = code
    return ok()
  }
  function revealReference() {
    const state = editable()
    if (!state.ok) return state
    if (!validCode(attempt.value.code))
      return fail('VALIDATION_ERROR', '请先编写代码', { code: '请输入代码' })
    attempt.value.revealed = true
    return ok()
  }
  function setRating(rating) {
    const state = editable()
    if (!state.ok) return state
    if (!attempt.value.revealed || !practiceRatings.includes(rating))
      return fail('VALIDATION_ERROR', '请先查看参考实现再选择状态')
    attempt.value.selfRating = rating
    return ok()
  }
  function submitStatus() {
    if (pendingPromise) return pendingPromise
    const a = attempt.value
    if (a?.submittedLogId && result.value)
      return Promise.resolve(ok(result.value))
    const state = editable()
    if (!state.ok) return Promise.resolve(state)
    if (
      !validCode(a.code) ||
      !a.revealed ||
      !practiceRatings.includes(a.selfRating)
    )
      return Promise.resolve(
        fail('VALIDATION_ERROR', '请编写代码、查看参考实现并选择状态'),
      )
    const payload = {
      attemptId: a.attemptId,
      sessionId: a.sessionId,
      exerciseSnapshot: structuredClone(toRaw(currentExercise.value)),
      sourceQuestionId: a.sourceQuestionId,
      submittedCode: a.code,
      selfRating: a.selfRating,
      commandId: intent?.commandId ?? crypto.randomUUID(),
    }
    if (
      intent &&
      (intent.submittedCode !== payload.submittedCode ||
        intent.selfRating !== payload.selfRating)
    )
      return Promise.resolve(
        fail(
          'DUPLICATE_SUBMISSION',
          '重试请保持原代码和状态；修改请重新开始训练',
        ),
      )
    intent = payload
    a.pending = true
    error.value = null
    const epoch = workspace.importEpoch
    pendingPromise = (async () => {
      try {
        const response = await workspace.execute('practice.submit', payload, {
          expectedRevision: workspace.revision,
        })
        if (attempt.value !== a || workspace.importEpoch !== epoch)
          return fail('REQUEST_CANCELLED', '会话已重置')
        if (!response.ok) {
          error.value = response.error
          return response
        }
        result.value = response.value
        a.submittedLogId = response.value.data.id
        return response
      } catch {
        const response = fail(
          'INTERNAL_ERROR',
          '保存未完成，请保留代码并重试',
          undefined,
          true,
        )
        error.value = response.error
        return response
      } finally {
        a.pending = false
        pendingPromise = null
      }
    })()
    return pendingPromise
  }
  function exitAttempt() {
    if (attempt.value?.pending) return
    attempt.value = null
    currentExercise.value = null
    result.value = null
    intent = null
    error.value = null
  }
  watch(
    () => workspace.importEpoch,
    () => {
      attempt.value = null
      currentExercise.value = null
      generatedExercises.value = []
      localExercises.value = []
      result.value = null
      intent = null
      error.value = {
        code: 'REQUEST_CANCELLED',
        message: '备份已恢复，训练会话已清空',
        retryable: false,
      }
    },
    { flush: 'sync' },
  )
  return {
    attempt,
    currentExercise,
    result,
    error,
    exercises,
    generatedExercises,
    loading,
    findExercises,
    loadExercises,
    startAttempt,
    setCode,
    revealReference,
    setRating,
    submitStatus,
    exitAttempt,
  }
})
