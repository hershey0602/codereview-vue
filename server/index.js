// Owner D. AI backend for the code-review app.
// Provider credentials are read from server-side environment variables only;
// they are never returned to the browser, logged, or written into the repo.
// When no provider is configured, capabilities stay false and no answer is
// invented: the API returns an explicit AI_UNAVAILABLE error.
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

export const capabilities = { chat: false, generate: false }

const LANGUAGES = new Set(['javascript', 'python', 'java', 'cpp', 'other'])
const DIFFICULTIES = new Set(['easy', 'medium', 'hard'])
const MAX_BODY_BYTES = 64 * 1024
const DEFAULT_TIMEOUT_MS = 20_000

export function readConfig(env = process.env) {
  const baseUrl = String(env.AI_BASE_URL ?? '')
    .trim()
    .replace(/\/+$/, '')
  const apiKey = String(env.AI_API_KEY ?? '').trim()
  const model = String(env.AI_MODEL ?? '').trim()
  const timeoutMs = Number(env.AI_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS)
  const allowedOrigins = String(env.AI_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  const configured = Boolean(
    baseUrl && apiKey && model && Number.isFinite(timeoutMs) && timeoutMs > 0,
  )
  return {
    baseUrl,
    apiKey,
    model,
    timeoutMs: configured ? timeoutMs : DEFAULT_TIMEOUT_MS,
    allowedOrigins,
    configured,
  }
}

function errorBody(code, message, retryable = false, status = undefined) {
  const error = { code, message, retryable }
  if (status !== undefined) error.status = status
  return { error }
}

function corsHeaders(req, config) {
  const origin = req.headers.origin
  if (!origin || config.allowedOrigins.length === 0) return {}
  if (config.allowedOrigins.includes('*')) {
    return { 'access-control-allow-origin': '*' }
  }
  if (config.allowedOrigins.includes(origin)) {
    return { 'access-control-allow-origin': origin, Vary: 'Origin' }
  }
  return {}
}

function send(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    ...headers,
  })
  res.end(body)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        return
      }
      if (!tooLarge) chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) {
        reject(
          errorBody(
            'AI_BAD_REQUEST',
            '请求内容过大，请精简后重试。',
            false,
            413,
          ),
        )
        return
      }
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve(text ? JSON.parse(text) : {})
      } catch {
        reject(errorBody('AI_BAD_REQUEST', '请求体不是合法 JSON。'))
      }
    })
    req.on('error', () => reject(errorBody('AI_BAD_REQUEST', '请求读取失败。')))
  })
}

function asText(value, maxLength) {
  return typeof value === 'string' && value.trim().length > 0
    ? value.slice(0, maxLength)
    : ''
}

function validateChat(input) {
  const messages = Array.isArray(input?.messages) ? input.messages : []
  const text = asText(input?.text ?? messages.at(-1)?.content, 4000)
  const questionId = asText(input?.questionId, 120)
  const requestId = asText(input?.requestId, 120)
  if (!text || !requestId || (!questionId && !input?.questionContext)) {
    return errorBody(
      'AI_BAD_REQUEST',
      '缺少 questionId、requestId 或问题内容。',
    )
  }
  if (typeof input.includeCode !== 'boolean') {
    return errorBody('AI_BAD_REQUEST', 'includeCode 必须是布尔值。')
  }
  const question =
    input.questionContext && typeof input.questionContext === 'object'
      ? input.questionContext
      : input.question && typeof input.question === 'object'
        ? input.question
        : {}
  return {
    value: {
      requestId,
      questionId,
      text,
      includeCode: input.includeCode,
      title: asText(question.title, 300),
      description: asText(question.description, 3000),
      messages: messages
        .slice(-10)
        .filter(
          (m) =>
            ['user', 'assistant'].includes(m?.role) &&
            typeof m.content === 'string' &&
            m.content.trim(),
        )
        .map((m) => ({ role: m.role, content: m.content.slice(0, 20000) })),
      code:
        input.includeCode === true &&
        typeof (input.code ?? question.code) === 'string'
          ? (input.code ?? question.code).slice(0, 20_000)
          : '',
    },
  }
}

function validateGenerate(input) {
  const requestId = asText(input?.requestId, 120)
  const language = input?.language
  const difficulty = input?.difficulty
  const count = input?.count
  const direction = input?.direction
  if (
    !requestId ||
    !LANGUAGES.has(language) ||
    !DIFFICULTIES.has(difficulty) ||
    ![1, 2, 3].includes(count) ||
    !['same', 'advanced'].includes(direction)
  ) {
    return errorBody(
      'AI_BAD_REQUEST',
      '出题参数不合法：语言、难度、方向或数量无效。',
    )
  }
  const tagIds = Array.isArray(input.tagIds)
    ? input.tagIds
        .filter((id) => typeof id === 'string' && id.length > 0)
        .slice(0, 20)
    : []
  const chapterId = typeof input.chapterId === 'string' ? input.chapterId : null
  const sourceQuestionId =
    typeof input.sourceQuestionId === 'string' ? input.sourceQuestionId : null
  const catalog =
    input.catalog && typeof input.catalog === 'object' ? input.catalog : {}
  return {
    value: {
      requestId,
      tagIds,
      chapterId,
      sourceQuestionId,
      sourceTitle: asText(input.sourceQuestionContext?.title, 100),
      sourceDescription: asText(input.sourceQuestionContext?.description, 3000),
      language,
      difficulty,
      direction,
      count,
      tagNames: Array.isArray(input.tagNames ?? catalog.tagNames)
        ? (input.tagNames ?? catalog.tagNames)
            .filter((name) => typeof name === 'string')
            .slice(0, 20)
        : [],
      chapterNames: Array.isArray(catalog.chapterNames)
        ? catalog.chapterNames
            .filter((name) => typeof name === 'string')
            .slice(0, 20)
        : [],
    },
  }
}

function chatMessages(input) {
  const context = [
    `题目标题：${input.title || '（未提供）'}`,
    `题目说明：${input.description || '（未提供）'}`,
    input.includeCode && input.code
      ? `用户选择发送的代码：\n${input.code}`
      : '用户未选择发送代码，不要假设任何代码内容。',
    `用户问题：${input.text}`,
  ].join('\n')
  return [
    {
      role: 'system',
      content:
        '你是编程错题辅导助手。结合题目与用户问题解释错因、给出可操作的解题提示，并分析容易遗漏的边界情况。不要编造题目里没有给出的代码或运行结果；信息不足时明确说明。回答使用简体中文。',
    },
    { role: 'user', content: context },
    ...(input.messages.length
      ? input.messages
      : [{ role: 'user', content: input.text }]),
  ]
}

function generateMessages(input) {
  const scope = [
    `语言：${input.language}`,
    `难度：${input.difficulty}`,
    `方向：${input.direction === 'advanced' ? '进阶变式' : '同类变式'}`,
    `考点：${input.tagNames.join('、') || '未指定'}`,
    `章节：${input.chapterNames.join('、') || '未指定'}`,
    input.sourceQuestionId ? `参考题目 ID：${input.sourceQuestionId}` : '',
    input.sourceTitle ? `参考题目：${input.sourceTitle}` : '',
    input.sourceDescription ? `参考题面：${input.sourceDescription}` : '',
  ]
    .filter(Boolean)
    .join('\n')
  return [
    {
      role: 'system',
      content:
        '你是编程练习题生成助手。只输出 JSON 数组，不要输出解释文字或代码围栏。每个元素必须包含 title、description、sampleInput、sampleOutput、referenceCode、explanation 六个字符串字段。题目要与给定考点/难度/语言匹配，说明答案由模型生成、尚未核验。',
    },
    {
      role: 'user',
      content: `${scope}\n\n请生成 ${input.count} 道编程练习。`,
    },
  ]
}

function stripCodeFence(text) {
  const trimmed = String(text || '').trim()
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return fenced ? fenced[1] : trimmed
}

function normalizeExercises(input, parsed) {
  const raw = Array.isArray(parsed) ? parsed : parsed?.exercises
  if (!Array.isArray(raw) || raw.length === 0) return []
  return raw.slice(0, input.count).map((item, index) => {
    const source = item && typeof item === 'object' ? item : {}
    return {
      id: randomUUID(),
      title: asText(source.title, 100) || `AI 生成练习 ${index + 1}`,
      chapterId: input.chapterId,
      tagIds: input.tagIds,
      language: input.language,
      difficulty: input.difficulty,
      description: asText(source.description, 6000),
      sampleInput:
        typeof source.sampleInput === 'string'
          ? source.sampleInput.slice(0, 4000)
          : '',
      sampleOutput:
        typeof source.sampleOutput === 'string'
          ? source.sampleOutput.slice(0, 4000)
          : '',
      referenceCode:
        typeof source.referenceCode === 'string'
          ? source.referenceCode.slice(0, 12000)
          : '',
      explanation: asText(source.explanation, 5000),
      sourceType: 'ai',
      sourceRef: `ai:${input.requestId}:${index + 1}`,
      verified: false,
      createdAt: new Date().toISOString(),
    }
  })
}

async function callModel(config, messages, signal, fetchImpl) {
  let response
  try {
    response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.4,
        stream: false,
      }),
      signal,
    })
  } catch (cause) {
    if (cause?.name === 'AbortError' || signal.aborted) {
      throw errorBody('AI_CANCELLED', '请求已取消或超时。', true)
    }
    throw errorBody('AI_UPSTREAM_ERROR', '无法连接模型服务。', true)
  }
  if (!response.ok) {
    const status = response.status
    throw errorBody(
      status === 429 || status >= 500 ? 'AI_UPSTREAM_ERROR' : 'AI_BAD_REQUEST',
      `模型服务返回 ${status}。`,
      status === 429 || status >= 500,
      status,
    )
  }
  let payload
  try {
    payload = await response.json()
  } catch {
    throw errorBody('AI_INVALID_RESPONSE', '模型响应无法解析。', true)
  }
  const content = payload?.choices?.[0]?.message?.content
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw errorBody('AI_INVALID_RESPONSE', '模型响应为空。', true)
  }
  return content
}

function attachAbort(req, res, config) {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, config.timeoutMs)
  const abort = () => controller.abort()
  res.on('close', () => {
    if (!res.writableEnded) abort()
  })
  req.on('aborted', abort)
  return {
    signal: controller.signal,
    cleanup: () => clearTimeout(timer),
    isTimedOut: () => timedOut,
  }
}

export function createServer(options = {}) {
  const config = readConfig(options.env ?? process.env)
  const fetchImpl = options.fetch ?? globalThis.fetch
  const availability = {
    chat: config.configured,
    generate: config.configured,
  }

  return http.createServer(async (req, res) => {
    const path = (req.url ?? '').split('?')[0]
    const headers = corsHeaders(req, config)

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        ...headers,
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': 'content-type',
      })
      res.end()
      return
    }

    if (req.method === 'GET' && path === '/api/ai/capabilities') {
      send(res, 200, availability, headers)
      return
    }

    const isChat = req.method === 'POST' && path === '/api/ai/chat'
    const isGenerate = req.method === 'POST' && path === '/api/ai/exercises'
    if (!isChat && !isGenerate) {
      send(res, 404, errorBody('NOT_FOUND', '接口不存在。'), headers)
      return
    }

    if (!config.configured) {
      send(
        res,
        503,
        errorBody(
          'AI_UNAVAILABLE',
          'AI 服务尚未连接，请在服务端配置 AI_BASE_URL、AI_API_KEY 与 AI_MODEL。',
        ),
        headers,
      )
      return
    }

    let abort
    try {
      abort = attachAbort(req, res, config)
      const input = await readBody(req)
      const validated = isChat ? validateChat(input) : validateGenerate(input)
      if (validated.error) {
        send(res, 400, validated, headers)
        return
      }

      const messages = isChat
        ? chatMessages(validated.value)
        : generateMessages(validated.value)
      const content = await callModel(config, messages, abort.signal, fetchImpl)

      if (isChat) {
        send(
          res,
          200,
          { requestId: validated.value.requestId, answer: content },
          headers,
        )
        return
      }

      let parsed
      try {
        parsed = JSON.parse(stripCodeFence(content))
      } catch {
        throw errorBody('AI_INVALID_RESPONSE', '出题结果不是合法 JSON。', true)
      }
      const exercises = normalizeExercises(validated.value, parsed)
      if (exercises.length !== validated.value.count) {
        throw errorBody('AI_INVALID_RESPONSE', '出题数量不符合要求。', true)
      }
      send(
        res,
        200,
        {
          requestId: validated.value.requestId,
          exercises,
          generatedBy: 'ai',
          verification: 'pending',
          notice: 'AI 生成，答案待核验',
        },
        headers,
      )
    } catch (failure) {
      if (res.writableEnded) return
      const problem =
        failure && failure.error
          ? failure
          : errorBody('AI_UPSTREAM_ERROR', 'AI 服务处理失败。', true)
      const code = problem.error.code
      const status =
        problem.error.status ??
        (code === 'AI_BAD_REQUEST'
          ? 400
          : code === 'AI_CANCELLED' && !abort?.isTimedOut()
            ? 499
            : code === 'AI_CANCELLED'
              ? 504
              : code === 'AI_NOT_CONFIGURED'
                ? 503
                : 502)
      send(res, status, problem, headers)
    } finally {
      abort?.cleanup()
    }
  })
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT ?? 3000)
  const server = createServer()
  server.listen(port, () => {
    const state = readConfig().configured ? 'configured' : 'unconfigured'
    console.log(`CodeReview AI endpoint (${state}) listening on ${port}`)
  })
}
