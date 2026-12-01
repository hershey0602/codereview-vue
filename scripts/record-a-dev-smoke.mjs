import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
let output =
  'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort\n'
const server = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    '--host',
    '127.0.0.1',
    '--port',
    '5173',
    '--strictPort',
  ],
  { stdio: ['ignore', 'pipe', 'pipe'] },
)
let exited = false,
  spawnError
server.on('exit', () => {
  exited = true
})
server.on('error', (error) => {
  spawnError = error
})
server.stdout.on('data', (data) => {
  output += data
})
server.stderr.on('data', (data) => {
  output += data
})
try {
  let response
  for (let attempt = 0; attempt < 40; attempt++) {
    if (spawnError) throw spawnError
    if (exited) throw Error('Vite exited before HTTP check')
    try {
      response = await fetch('http://127.0.0.1:5173/')
      break
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
  if (!response?.ok) throw Error('Vite did not return HTTP 200')
  const body = await response.text()
  if (!body.includes('/src/main.js')) throw Error('Vue entry missing')
  const harness = await fetch(
    'http://127.0.0.1:5173/tests/a/browser-harness.html',
  )
  if (!harness.ok) throw Error('Browser harness unavailable')
  output +=
    'PASS: HTTP 200; Vue entry /src/main.js; component test page HTTP 200.\nThis is a server smoke check, separate from recorded Chrome QA.\n'
} catch (error) {
  output += `FAIL: ${error.message}\n`
  process.exitCode = 1
} finally {
  server.kill()
  output += 'Dev server stopped after check.\n'
  writeFileSync('handoff/A/evidence/dev-smoke.txt', output)
  console.log(output)
}
