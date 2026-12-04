import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chat, generate, getCapabilities } from '../../src/services/aiClient.js'
import { cloneFixture } from './support.js'
const payload = () => ({
  requestId: 'r',
  questionContext: {
    title: '题目',
    description: '题干',
    tagNames: ['二分查找'],
    language: 'javascript',
  },
  messages: [{ role: 'user', content: '给个提示' }],
  includeCode: false,
})
const generation = () => ({
  requestId: 'r',
  count: 1,
  tagIds: ['tag-binary', 'tag-boundary'],
  tagNames: ['二分查找', '边界条件'],
  chapterId: 'ch-search',
  language: 'javascript',
  difficulty: 'medium',
  direction: 'same',
})
beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
describe('C10 same-origin AI client', () => {
  it.each([null, { role: 'user', content: 42 }])(
    'returns validation error for malformed history %j',
    async (message) => {
      const response = await chat({ ...payload(), messages: [message] })
      expect(response.error.code).toBe('VALIDATION_ERROR')
      expect(fetch).not.toHaveBeenCalled()
    },
  )
  it('maps absent backend to false capabilities', async () => {
    fetch.mockResolvedValue(new Response('missing', { status: 404 }))
    expect(await getCapabilities()).toEqual({
      ok: true,
      value: { chat: false, generate: false },
    })
  })
  it.each([
    [400, 'VALIDATION_ERROR'],
    [401, 'AI_UNAUTHORIZED'],
    [403, 'AI_UNAUTHORIZED'],
    [429, 'AI_RATE_LIMITED'],
    [503, 'AI_UNAVAILABLE'],
    [504, 'AI_TIMEOUT'],
  ])('maps HTTP %s to %s', async (status, code) => {
    fetch.mockResolvedValue(new Response('', { status }))
    expect(
      (await chat(payload(), new AbortController().signal)).error.code,
    ).toBe(code)
  })
  it('uses a fixed same-origin URL and validates request ID and JSON', async () => {
    fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ requestId: 'r', answer: '提示' })),
    )
    expect((await chat(payload(), new AbortController().signal)).ok).toBe(true)
    expect(fetch.mock.calls[0][0]).toBe('/api/ai/chat')
    expect(fetch.mock.calls[0][1].credentials).toBe('same-origin')
    fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ requestId: 'wrong', answer: '提示' })),
    )
    expect(
      (await chat(payload(), new AbortController().signal)).error.code,
    ).toBe('AI_INVALID_RESPONSE')
    fetch.mockResolvedValueOnce(new Response('<html>'))
    expect(
      (await chat(payload(), new AbortController().signal)).error.code,
    ).toBe('AI_INVALID_RESPONSE')
  })
  it('limits length/history/bytes and refuses unconsented code before fetch', async () => {
    expect(
      (
        await chat(
          {
            ...payload(),
            messages: [{ role: 'user', content: 'a'.repeat(2001) }],
          },
          new AbortController().signal,
        )
      ).ok,
    ).toBe(false)
    const p = payload()
    p.questionContext.code = 'secret'
    expect((await chat(p, new AbortController().signal)).ok).toBe(false)
    expect(
      (
        await chat(
          {
            ...payload(),
            messages: Array(11).fill({ role: 'user', content: 'a' }),
          },
          new AbortController().signal,
        )
      ).ok,
    ).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('supports immediate abort and a 30 second timeout', async () => {
    const controller = new AbortController()
    controller.abort()
    expect((await chat(payload(), controller.signal)).error.code).toBe(
      'REQUEST_CANCELLED',
    )
    vi.useFakeTimers()
    fetch.mockImplementation(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          )
        }),
    )
    const pending = generate(generation(), new AbortController().signal)
    await vi.advanceTimersByTimeAsync(30000)
    expect((await pending).error.code).toBe('AI_TIMEOUT')
  })
  it.each([
    { options: ['A'] },
    { referenceCode: '' },
    { tagIds: ['unknown'] },
    { verified: true },
    { language: 'python' },
  ])('rejects invalid generated programming response %j', async (extra) => {
    const exercise = {
      ...cloneFixture().exercises[0],
      sourceType: 'ai',
      ...extra,
    }
    fetch.mockResolvedValue(
      new Response(JSON.stringify({ requestId: 'r', exercises: [exercise] })),
    )
    expect(
      (await generate(generation(), new AbortController().signal)).error.code,
    ).toBe('AI_INVALID_RESPONSE')
  })
  it('accepts valid unverified generated exercise', async () => {
    const exercise = { ...cloneFixture().exercises[0], sourceType: 'ai' }
    fetch.mockResolvedValue(
      new Response(JSON.stringify({ requestId: 'r', exercises: [exercise] })),
    )
    expect(
      (await generate(generation(), new AbortController().signal)).value
        .exercises[0].verified,
    ).toBe(false)
  })
})
