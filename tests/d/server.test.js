import http from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'
import { createServer } from '../../server/index.js'

function request(server, method, path) {
  return new Promise((resolve, reject) => {
    const address = server.address()
    const req = http.request(
      { host: '127.0.0.1', port: address.port, method, path },
      (res) => {
        let body = ''
        res.on('data', (chunk) => (body += chunk))
        res.on('end', () =>
          resolve({ status: res.statusCode, body: JSON.parse(body) }),
        )
      },
    )
    req.on('error', reject)
    req.end()
  })
}

describe('conditional AI server', () => {
  let server
  afterEach(async () => {
    if (server) await new Promise((resolve) => server.close(resolve))
    server = null
  })

  it('reports capabilities false without any provider configuration', async () => {
    server = createServer()
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const result = await request(server, 'GET', '/api/ai/capabilities')
    expect(result.status).toBe(200)
    expect(result.body).toEqual({ chat: false, generate: false })
  })

  it('returns an explicit unavailable error instead of a fabricated answer', async () => {
    server = createServer()
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    for (const path of ['/api/ai/chat', '/api/ai/exercises']) {
      const result = await request(server, 'POST', path)
      expect(result.status).toBe(503)
      expect(result.body.error.code).toBe('AI_UNAVAILABLE')
      expect(result.body.answer).toBeUndefined()
    }
  })
})
