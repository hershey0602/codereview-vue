import { defineStore } from 'pinia'
import { reactive, ref, watch } from 'vue'
import { useWorkspaceStore } from './workspace.js'
import * as client from '../services/aiClient.js'
import { fail, ok } from '../domain/reviewRules.js'
import { validExercise } from '../domain/practiceRules.js'

export const useAiStore = defineStore('ai', () => {
  const workspace = useWorkspaceStore()
  const availability = ref({ chat: false, generate: false })
  const sessionsByQuestionId = reactive({})
  const pendingByRequestId = reactive({})
  const errorsByQuestionId = reactive({})
  const controllers = new Map(),
    keys = new Map(),
    generation = new Map()
  let capabilityPromise
  async function refreshCapabilities() {
    if (capabilityPromise) return capabilityPromise
    capabilityPromise = client
      .getCapabilities()
      .then((response) => {
        availability.value = response.ok
          ? response.value
          : { chat: false, generate: false }
        return response
      })
      .finally(() => {
        capabilityPromise = null
      })
    return capabilityPromise
  }
  function context(question, includeCode) {
    return {
      title: question.title,
      description: question.description,
      language: question.language,
      tagNames: question.tagIds
        .map((id) => workspace.db.tags.find((t) => t.id === id)?.name)
        .filter(Boolean),
      ...(question.note ? { note: question.note } : {}),
      ...(includeCode ? { code: question.wrongCode } : {}),
    }
  }
  function begin(requestId, key) {
    if (controllers.has(requestId) || [...keys.values()].includes(key))
      return null
    const controller = new AbortController()
    controllers.set(requestId, controller)
    keys.set(requestId, key)
    pendingByRequestId[requestId] = true
    return controller
  }
  function finish(requestId) {
    controllers.delete(requestId)
    keys.delete(requestId)
    delete pendingByRequestId[requestId]
  }
  async function sendMessage(input) {
    const question = workspace.db.questions.find(
      (q) => q.id === input.questionId,
    )
    if (!question) return fail('NOT_FOUND', '题目不存在或已删除')
    if (
      typeof input.text !== 'string' ||
      !input.text.trim() ||
      Array.from(input.text).length > 2000
    )
      return fail('VALIDATION_ERROR', '请输入 1–2000 字问题')
    if (!availability.value.chat)
      return fail('AI_UNAVAILABLE', 'AI服务尚未连接')
    const controller = begin(input.requestId, input.questionId)
    if (!controller)
      return fail('DUPLICATE_SUBMISSION', '当前题目正在请求，请稍候')
    const epoch = workspace.importEpoch,
      version = generation.get(input.questionId) ?? 0
    const history = sessionsByQuestionId[input.questionId] ?? []
    const user = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input.text,
      createdAt: new Date().toISOString(),
    }
    const response = await client.chat(
      {
        requestId: input.requestId,
        questionContext: context(question, input.includeCode),
        includeCode: input.includeCode,
        messages: [...history, user]
          .slice(-10)
          .map(({ role, content }) => ({ role, content })),
      },
      controller.signal,
    )
    finish(input.requestId)
    if (
      controller.signal.aborted ||
      epoch !== workspace.importEpoch ||
      version !== (generation.get(input.questionId) ?? 0) ||
      !workspace.db.questions.some((q) => q.id === input.questionId)
    )
      return fail('REQUEST_CANCELLED', '请求已取消')
    if (!response.ok) {
      errorsByQuestionId[input.questionId] = response.error
      return response
    }
    const message = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: response.value.answer,
      createdAt: new Date().toISOString(),
    }
    sessionsByQuestionId[input.questionId] = [...history, user, message].slice(
      -20,
    )
    delete errorsByQuestionId[input.questionId]
    return ok(message)
  }
  async function generateExercises(input, requestId) {
    if (!availability.value.generate)
      return fail('AI_UNAVAILABLE', 'AI服务尚未连接')
    if (
      input.tagIds.some((id) => !workspace.db.tags.some((t) => t.id === id)) ||
      (input.chapterId &&
        !workspace.db.chapters.some((c) => c.id === input.chapterId)) ||
      (input.sourceQuestionId &&
        !workspace.db.questions.some((q) => q.id === input.sourceQuestionId))
    )
      return fail('VALIDATION_ERROR', '标签、章节或来源错题已失效')
    const controller = begin(requestId, 'generate')
    if (!controller) return fail('DUPLICATE_SUBMISSION', '正在生成，请稍候')
    const epoch = workspace.importEpoch
    const question = workspace.db.questions.find(
      (q) => q.id === input.sourceQuestionId,
    )
    const response = await client.generate(
      {
        requestId,
        tagIds: input.tagIds,
        tagNames: input.tagIds.map(
          (id) => workspace.db.tags.find((t) => t.id === id).name,
        ),
        chapterId: input.chapterId,
        language: input.language,
        difficulty: input.difficulty,
        direction: input.direction,
        count: input.count,
        ...(question
          ? { sourceQuestionContext: context(question, false) }
          : {}),
      },
      controller.signal,
    )
    finish(requestId)
    if (controller.signal.aborted || epoch !== workspace.importEpoch)
      return fail('REQUEST_CANCELLED', '请求已取消')
    if (!response.ok) return response
    if (!response.value.exercises.every((e) => validExercise(e, workspace.db)))
      return fail('AI_INVALID_RESPONSE', '生成题引用了无效的标签或章节')
    return ok(response.value.exercises)
  }
  function cancel(requestId) {
    controllers.get(requestId)?.abort()
  }
  function clearConversation(questionId) {
    generation.set(questionId, (generation.get(questionId) ?? 0) + 1)
    for (const [requestId, key] of keys)
      if (key === questionId) cancel(requestId)
    delete sessionsByQuestionId[questionId]
    delete errorsByQuestionId[questionId]
  }
  watch(
    () => workspace.importEpoch,
    () => {
      for (const controller of controllers.values()) controller.abort()
      for (const key of Object.keys(sessionsByQuestionId))
        clearConversation(key)
      for (const key of Object.keys(errorsByQuestionId))
        delete errorsByQuestionId[key]
    },
    { flush: 'sync' },
  )
  return {
    availability,
    sessionsByQuestionId,
    pendingByRequestId,
    errorsByQuestionId,
    refreshCapabilities,
    sendMessage,
    generateExercises,
    cancel,
    clearConversation,
  }
})
