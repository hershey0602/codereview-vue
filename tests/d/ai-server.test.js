import http from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createServer } from '../../server/index.js'

function request(server, method, path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const address = server.address()
    const payload = body === undefined ? undefined : JSON.stringify(body)
    const req = http.request(
      {
        host: '127.0.0.1',
        port: address.port,
        method,
        path,
        headers: {
          ...(payload ? { 'content-type': 'application/json' } : {}),
          ...headers,
        },
      },
      (res) => {
        let text = ''
        res.on('data', (chunk) => (text += chunk))
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            text,
            body: text ? JSON.parse(text) : null,
          }),
        )
      },
    )
    req.on('error', reject)
    if (payload) req.write(payload)
    req.end()
  })
}

const env = {
  AI_BASE_URL: 'https://model.example/v1',
  AI_API_KEY: 'server-only-secret',
  AI_MODEL: 'real-model-1',
  AI_TIMEOUT_MS: '2000',
}

function modelReply(content) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content } }] }),
  }
}

describe('D-owned AI backend (real provider wiring)', () => {
  let server
  afterEach(async () => {
    if (server) await new Promise((resolve) => server.close(resolve))
    server = null
    vi.restoreAllMocks()
  })

  it('reports capabilities true only when provider env is complete', async () => {
    server = createServer({ env })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const ready = await request(server, 'GET', '/api/ai/capabilities')
    expect(ready.body).toEqual({ chat: true, generate: true })

    await new Promise((resolve) => server.close(resolve))
    server = createServer({ env: { ...env, AI_API_KEY: '' } })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const missing = await request(server, 'GET', '/api/ai/capabilities')
    expect(missing.body).toEqual({ chat: false, generate: false })
  })

  it('calls the configured model and returns the real answer without leaking the key', async () => {
    const fetchMock = vi.fn(async () => modelReply('边界情况要考虑空输入。'))
    server = createServer({ env, fetch: fetchMock })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

    const result = await request(server, 'POST', '/api/ai/chat', {
      questionId: 'q-1',
      requestId: 'req-1',
      text: '为什么错了？',
      includeCode: false,
      code: 'SECRET_USER_CODE',
      question: { title: '两数之和', description: '补全函数' },
    })

    expect(result.status).toBe(200)
    expect(result.body).toEqual({
      requestId: 'req-1',
      answer: '边界情况要考虑空输入。',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://model.example/v1/chat/completions')
    expect(init.headers.authorization).toBe('Bearer server-only-secret')
    const messages = JSON.parse(init.body).messages
    expect(messages[0].role).toBe('system')
    expect(messages[1].content).toContain('用户问题：为什么错了？')
    expect(messages[1].content).not.toContain('SECRET_USER_CODE')
    expect(messages[1].content).toContain('用户未选择发送代码')
    expect(JSON.stringify(result.body)).not.toContain('server-only-secret')
  })

  it('includes code only after the user chooses to send it', async () => {
    const fetchMock = vi.fn(async () => modelReply('已结合代码分析。'))
    server = createServer({ env, fetch: fetchMock })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

    await request(server, 'POST', '/api/ai/chat', {
      questionId: 'q-1',
      requestId: 'req-2',
      text: '看这段',
      includeCode: true,
      code: 'return -1;',
    })

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body).messages[1].content
    expect(sent).toContain('用户选择发送的代码')
    expect(sent).toContain('return -1;')
  })

  it('returns validation errors for bad chat payloads', async () => {
    const fetchMock = vi.fn()
    server = createServer({ env, fetch: fetchMock })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

    const missing = await request(server, 'POST', '/api/ai/chat', {
      questionId: 'q-1',
      text: 'hi',
    })
    expect(missing.status).toBe(400)
    expect(missing.body.error.code).toBe('AI_BAD_REQUEST')

    const badFlag = await request(server, 'POST', '/api/ai/chat', {
      questionId: 'q-1',
      requestId: 'req-3',
      text: 'hi',
      includeCode: 'yes',
    })
    expect(badFlag.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('accepts the actual frontend conversation and forwards selected code and history', async () => {
    const fetchMock = vi.fn(async () => modelReply('可以先检查边界。'))
    server = createServer({ env, fetch: fetchMock })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const result = await request(server, 'POST', '/api/ai/chat', {
      requestId: 'frontend-1',
      includeCode: true,
      questionContext: {
        title: '边界',
        description: '查找',
        language: 'javascript',
        tagNames: ['二分'],
        code: 'return -1',
      },
      messages: [
        { role: 'user', content: '第一次' },
        { role: 'assistant', content: '先看边界' },
        { role: 'user', content: '然后呢？' },
      ],
    })
    expect(result.status).toBe(200)
    const messages = JSON.parse(fetchMock.mock.calls[0][1].body).messages
    expect(messages[1].content).toContain('return -1')
    expect(messages.at(-1).content).toBe('然后呢？')
    expect(messages.at(-2).content).toBe('先看边界')
  })

  it('includes the actual frontend tag names in the generation prompt', async () => {
    const fetchMock = vi.fn(async () =>
      modelReply(
        '[{"title":"练习","description":"查找","referenceCode":"return 1","explanation":"边界"}]',
      ),
    )
    server = createServer({ env, fetch: fetchMock })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const result = await request(server, 'POST', '/api/ai/exercises', {
      requestId: 'frontend-2',
      tagIds: ['tag-binary'],
      tagNames: ['二分查找'],
      chapterId: null,
      language: 'javascript',
      difficulty: 'medium',
      direction: 'same',
      count: 1,
    })
    expect(result.status).toBe(200)
    expect(
      JSON.parse(fetchMock.mock.calls[0][1].body).messages[1].content,
    ).toContain('二分查找')
  })

  it('generates training exercises marked as AI-generated and unverified', async () => {
    const completion = `\`\`\`json
[
  {
    "title": "变式练习",
    "description": "实现函数并考虑边界",
    "sampleInput": "1 2",
    "sampleOutput": "3",
    "referenceCode": "return a + b",
    "explanation": "注意空输入"
  }
]
\`\`\``
    const fetchMock = vi.fn(async () => modelReply(completion))
    server = createServer({ env, fetch: fetchMock })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

    const result = await request(server, 'POST', '/api/ai/exercises', {
      requestId: 'gen-1',
      tagIds: ['tag-1'],
      chapterId: 'chapter-1',
      sourceQuestionId: 'q-9',
      language: 'javascript',
      difficulty: 'medium',
      direction: 'same',
      count: 1,
      catalog: { tagNames: ['数组'], chapterNames: ['基础'] },
    })

    expect(result.status).toBe(200)
    expect(result.body.generatedBy).toBe('ai')
    expect(result.body.verification).toBe('pending')
    expect(result.body.notice).toContain('答案待核验')
    const exercise = result.body.exercises[0]
    expect(exercise).toMatchObject({
      chapterId: 'chapter-1',
      tagIds: ['tag-1'],
      language: 'javascript',
      difficulty: 'medium',
      sourceType: 'ai',
      sourceRef: 'ai:gen-1:1',
      verified: false,
    })
    expect(exercise.id).toBeTruthy()
    expect(exercise.createdAt).toBeTruthy()
    const prompt = JSON.parse(fetchMock.mock.calls[0][1].body).messages[1]
      .content
    expect(prompt).toContain('考点：数组')
    expect(prompt).toContain('生成 1 道编程练习')
  })

  it('rejects invalid generation inputs before calling the provider', async () => {
    const fetchMock = vi.fn()
    server = createServer({ env, fetch: fetchMock })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

    const result = await request(server, 'POST', '/api/ai/exercises', {
      requestId: 'gen-2',
      language: 'cobol',
      difficulty: 'medium',
      direction: 'same',
      count: 5,
    })
    expect(result.status).toBe(400)
    expect(result.body.error.code).toBe('AI_BAD_REQUEST')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('surfaces timeouts and upstream failures without fabricated answers', async () => {
    const slow = vi.fn(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            const error = new Error('aborted')
            error.name = 'AbortError'
            reject(error)
          })
        }),
    )
    server = createServer({ env: { ...env, AI_TIMEOUT_MS: '20' }, fetch: slow })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const timedOut = await request(server, 'POST', '/api/ai/chat', {
      questionId: 'q-1',
      requestId: 'req-timeout',
      text: 'hi',
      includeCode: false,
    })
    expect(timedOut.status).toBe(504)
    expect(timedOut.body.error.code).toBe('AI_CANCELLED')
    expect(timedOut.body.answer).toBeUndefined()

    await new Promise((resolve) => server.close(resolve))
    server = createServer({
      env,
      fetch: vi.fn(async () => ({ ok: false, status: 429 })),
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const limited = await request(server, 'POST', '/api/ai/chat', {
      questionId: 'q-1',
      requestId: 'req-429',
      text: 'hi',
      includeCode: false,
    })
    expect(limited.status).toBe(429)
    expect(limited.body.error.code).toBe('AI_UPSTREAM_ERROR')
    expect(limited.body.error.retryable).toBe(true)
    expect(limited.body.error.message).not.toContain('server-only-secret')
  })

  it('supports explicit CORS origins and rejects oversized bodies', async () => {
    server = createServer({
      env: { ...env, AI_ALLOWED_ORIGINS: 'https://app.example' },
      fetch: vi.fn(async () => modelReply('ok')),
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

    const allowed = await request(
      server,
      'GET',
      '/api/ai/capabilities',
      undefined,
      {
        origin: 'https://app.example',
      },
    )
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://app.example',
    )

    const denied = await request(
      server,
      'GET',
      '/api/ai/capabilities',
      undefined,
      {
        origin: 'https://evil.example',
      },
    )
    expect(denied.headers['access-control-allow-origin']).toBeUndefined()

    const huge = await request(server, 'POST', '/api/ai/chat', {
      questionId: 'q-1',
      requestId: 'req-big',
      text: 'x'.repeat(70 * 1024),
      includeCode: false,
    })
    expect(huge.status).toBe(413)
    expect(huge.body.error.code).toBe('AI_BAD_REQUEST')
  })
})
