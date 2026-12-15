import { afterEach, expect, it, vi } from 'vitest'
import { createServer } from '../../server/index.js'
import { chat, generate } from '../../src/services/aiClient.js'

let server
afterEach(async () => {
  vi.unstubAllGlobals()
  if (server) await new Promise((resolve) => server.close(resolve))
  server = null
})

it('connects the real frontend client to the backend for chat and training', async () => {
  const modelFetch = vi.fn(async (_url, request) => {
    const messages = JSON.parse(request.body).messages
    const isGenerate = messages[0].content.includes('生成助手')
    const content = isGenerate
      ? JSON.stringify([
          {
            title: '练习',
            description: '查找',
            referenceCode: 'return 1',
            explanation: '边界',
          },
        ])
      : '请检查边界'
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content } }] }),
    }
  })
  server = createServer({
    env: {
      AI_BASE_URL: 'https://model.example/v1',
      AI_API_KEY: 'test',
      AI_MODEL: 'test',
    },
    fetch: modelFetch,
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const realFetch = globalThis.fetch
  vi.stubGlobal('fetch', (url, options) =>
    realFetch(`http://127.0.0.1:${server.address().port}${url}`, options),
  )
  const reply = await chat({
    requestId: 'chat-1',
    includeCode: false,
    questionContext: {
      title: '边界',
      description: '查找',
      language: 'javascript',
      tagNames: ['二分查找'],
    },
    messages: [{ role: 'user', content: '如何处理？' }],
  })
  expect(reply).toMatchObject({ ok: true, value: { answer: '请检查边界' } })
  const generated = await generate({
    requestId: 'generate-1',
    tagIds: ['tag-binary'],
    tagNames: ['二分查找'],
    chapterId: null,
    language: 'javascript',
    difficulty: 'medium',
    direction: 'same',
    count: 1,
  })
  expect(generated).toMatchObject({
    ok: true,
    value: {
      exercises: [{ title: '练习', sourceType: 'ai', verified: false }],
    },
  })
  expect(
    JSON.parse(modelFetch.mock.calls[1][1].body).messages[1].content,
  ).toContain('二分查找')
})
