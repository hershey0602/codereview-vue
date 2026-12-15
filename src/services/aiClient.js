import {
  difficulties,
  fail,
  languages,
  ok,
  validId,
} from '../domain/reviewRules.js'
import { validExercise } from '../domain/practiceRules.js'

const length = (s) => (typeof s === 'string' ? Array.from(s).length : Infinity)
const errors = {
  400: ['VALIDATION_ERROR', 'AI 请求内容无效', false],
  401: ['AI_UNAUTHORIZED', 'AI 服务需要授权', false],
  403: ['AI_UNAUTHORIZED', '没有 AI 服务访问权限', false],
  429: ['AI_RATE_LIMITED', '请求过于频繁，请稍后重试', true],
  503: ['AI_UNAVAILABLE', 'AI服务尚未连接', true],
  504: ['AI_TIMEOUT', 'AI 请求超时，请重试', true],
}
async function request(path, payload, signal, validate) {
  if (signal?.aborted) return fail('REQUEST_CANCELLED', '请求已取消')
  const controller = new AbortController()
  let timedOut = false
  const cancel = () => controller.abort()
  signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, 30000)
  try {
    const base = (import.meta.env.VITE_AI_BASE_URL || '').replace(/\/+$/, '')
    const response = await fetch(`${base}/api/ai/${path}`, {
      method: payload ? 'POST' : 'GET',
      credentials: 'same-origin',
      headers: payload
        ? { 'Content-Type': 'application/json', Accept: 'application/json' }
        : { Accept: 'application/json' },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
      signal: controller.signal,
    })
    if (!response.ok) {
      const [code, message, retryable] = errors[response.status] ?? [
        'AI_UNAVAILABLE',
        'AI 服务暂时不可用',
        true,
      ]
      return fail(code, message, undefined, retryable)
    }
    if (Number(response.headers.get('content-length')) > 1024 * 1024)
      return fail('AI_INVALID_RESPONSE', 'AI 返回内容过大')
    const raw = await response.text()
    if (new TextEncoder().encode(raw).length > 1024 * 1024)
      return fail('AI_INVALID_RESPONSE', 'AI 返回内容过大')
    const value = JSON.parse(raw)
    if (!validate(value))
      return fail('AI_INVALID_RESPONSE', 'AI 返回格式不符合编程题契约，请重试')
    if (signal?.aborted) return fail('REQUEST_CANCELLED', '请求已取消')
    return ok(value)
  } catch (error) {
    if (timedOut)
      return fail('AI_TIMEOUT', 'AI 请求超过 30 秒，请重试', undefined, true)
    if (signal?.aborted || error.name === 'AbortError')
      return fail('REQUEST_CANCELLED', '请求已取消')
    if (error instanceof SyntaxError)
      return fail('AI_INVALID_RESPONSE', 'AI 返回了无效 JSON')
    return fail('AI_UNAVAILABLE', 'AI服务尚未连接', undefined, true)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}
function requestSize(payload) {
  try {
    return new TextEncoder().encode(JSON.stringify(payload)).length <= 65536
  } catch {
    return false
  }
}
export async function getCapabilities(signal) {
  const result = await request(
    'capabilities',
    null,
    signal,
    (v) => v && typeof v.chat === 'boolean' && typeof v.generate === 'boolean',
  )
  if (!result.ok && result.error.code === 'AI_UNAVAILABLE')
    return ok({ chat: false, generate: false })
  return result
}
export async function chat(payload, signal) {
  const context = payload?.questionContext
  if (
    !validId(payload?.requestId) ||
    !context ||
    length(context.title) > 100 ||
    length(context.description) > 10000 ||
    !languages.includes(context.language) ||
    !Array.isArray(context.tagNames) ||
    context.tagNames.some((s) => length(s) > 30) ||
    (context.note !== undefined && length(context.note) > 10000) ||
    (context.code !== undefined &&
      (length(context.code) > 20000 || !payload.includeCode)) ||
    typeof payload.includeCode !== 'boolean' ||
    !Array.isArray(payload.messages) ||
    !payload.messages.length ||
    payload.messages.length > 10 ||
    payload.messages.some(
      (m) =>
        !m ||
        !['user', 'assistant'].includes(m.role) ||
        typeof m.content !== 'string' ||
        !m.content.trim() ||
        length(m.content) > (m.role === 'user' ? 2000 : 20000),
    ) ||
    payload.messages.at(-1)?.role !== 'user' ||
    !requestSize(payload)
  )
    return fail('VALIDATION_ERROR', '提问、上下文或历史超出限制')
  return request(
    'chat',
    payload,
    signal,
    (v) =>
      v?.requestId === payload.requestId &&
      typeof v.answer === 'string' &&
      !!v.answer.trim() &&
      length(v.answer) <= 20000,
  )
}
export async function generate(payload, signal) {
  if (
    !validId(payload?.requestId) ||
    ![1, 2, 3].includes(payload.count) ||
    !Array.isArray(payload.tagIds) ||
    !payload.tagIds.length ||
    payload.tagIds.length > 3 ||
    payload.tagIds.some((id) => !validId(id)) ||
    new Set(payload.tagIds).size !== payload.tagIds.length ||
    !Array.isArray(payload.tagNames) ||
    payload.tagNames.length !== payload.tagIds.length ||
    payload.tagNames.some((s) => length(s) > 30) ||
    !languages.includes(payload.language) ||
    !difficulties.includes(payload.difficulty) ||
    !['same', 'advanced'].includes(payload.direction) ||
    !requestSize(payload)
  )
    return fail(
      'VALIDATION_ERROR',
      '请选择 1–3 个标签、1–3 道题和有效的语言难度',
    )
  return request(
    'exercises',
    payload,
    signal,
    (v) =>
      v?.requestId === payload.requestId &&
      Array.isArray(v.exercises) &&
      v.exercises.length === payload.count &&
      new Set(v.exercises.map((e) => e?.id)).size === v.exercises.length &&
      v.exercises.every(
        (e) =>
          validExercise(e) &&
          e.sourceType === 'ai' &&
          e.verified === false &&
          e.language === payload.language &&
          e.difficulty === payload.difficulty &&
          e.chapterId === (payload.chapterId ?? null) &&
          e.tagIds.every((id) => payload.tagIds.includes(id)),
      ),
  )
}
