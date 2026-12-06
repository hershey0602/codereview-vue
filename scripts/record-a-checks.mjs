import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
const directory = process.argv[2] ?? 'handoff/A/evidence'
mkdirSync(directory, { recursive: true })
const commands = [
  ['lint', 'npm run lint'],
  ['format', 'npm run format:check'],
  ['tests', 'npm run test'],
  ['contracts', 'npm run check:contracts'],
  ['ownership', 'node scripts/check-a-ownership.mjs'],
  ['build', 'npm run build'],
]
const results = []
for (const [name, command] of commands) {
  const startedAt = new Date().toISOString()
  const result = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-Command', command.replace(/^npm /, 'npm.cmd ')],
    { encoding: 'utf8', timeout: 120000 },
  )
  writeFileSync(
    `${directory}/${name}.txt`,
    `${command}\nStarted: ${startedAt}\nExit: ${result.status}\n${result.stdout ?? ''}${result.stderr ?? ''}${result.error?.message ?? ''}`,
  )
  results.push({
    command,
    startedAt,
    exitCode: result.status,
    error: result.error?.message ?? null,
    evidence: `${directory}/${name}.txt`,
  })
  console.log(`${command}: ${result.status}`)
}
writeFileSync(
  `${directory}/checks.json`,
  JSON.stringify({ results }, null, 2) + '\n',
)
if (results.some((result) => result.exitCode !== 0)) process.exitCode = 1
