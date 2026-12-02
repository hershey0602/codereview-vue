// Owner D. Conditional P1 AI surface. No provider account/deployment conditions
// are met in this environment, so capabilities are honestly false and no
// upstream request or fabricated answer is ever produced.
import http from 'node:http'
import { fileURLToPath } from 'node:url'

export const capabilities = { chat: false, generate: false }

function send(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}

export function createServer() {
  return http.createServer((req, res) => {
    const path = (req.url ?? '').split('?')[0]
    if (req.method === 'GET' && path === '/api/ai/capabilities') {
      send(res, 200, capabilities)
      return
    }
    if (
      req.method === 'POST' &&
      (path === '/api/ai/chat' || path === '/api/ai/exercises')
    ) {
      send(res, 503, {
        error: {
          code: 'AI_UNAVAILABLE',
          message: 'AI 服务尚未连接，没有可用的真实模型或授权部署。',
          retryable: false,
        },
      })
      return
    }
    send(res, 404, {
      error: { code: 'NOT_FOUND', message: '接口不存在', retryable: false },
    })
  })
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT ?? 3000)
  createServer().listen(port, () => {
    console.log(
      `CodeReview AI endpoint (capabilities=false) listening on ${port}`,
    )
  })
}
