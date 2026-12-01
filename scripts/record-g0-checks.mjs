import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
const directory = 'handoff/准备工作/evidence'
mkdirSync(directory, { recursive: true })
const results = []
for (const [name, args] of [
  ['install', ['install']],
  ['lint', ['run', 'lint']],
  ['format-check', ['run', 'format:check']],
  ['test', ['run', 'test']],
  ['contracts', ['run', 'check:contracts']],
  ['build', ['run', 'build']],
]) {
  const output = spawnSync(
    process.platform === 'win32' ? 'cmd.exe' : 'npm',
    process.platform === 'win32'
      ? ['/d', '/s', '/c', 'npm.cmd', ...args]
      : args,
    { encoding: 'utf8', timeout: 180000 },
  )
  const text = (output.stdout ?? '') + (output.stderr ?? '')
  writeFileSync(`${directory}/${name}.txt`, text)
  results.push({
    name,
    command: `npm ${args.join(' ')}`,
    exitCode: output.status,
    error: output.error?.message ?? null,
  })
  console.log(`${name}: ${output.status}`)
}
writeFileSync(
  `${directory}/checks.json`,
  JSON.stringify(
    {
      node: process.version,
      platform: process.platform,
      executedAt: new Date().toISOString(),
      results,
    },
    null,
    2,
  ) + '\n',
)
if (results.some((r) => r.exitCode !== 0)) process.exitCode = 1
