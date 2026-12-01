import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const policy = JSON.parse(
  readFileSync('team/07_冻结接口与联调/FILE_OWNERSHIP.json', 'utf8'),
)
const git = (...args) =>
  execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
    encoding: 'utf8',
  })
    .trim()
    .split('\n')
    .filter(Boolean)
const baseline = process.env.CODEREVIEW_OWNERSHIP_BASE ?? 'parallel-ready-v1'
const files = new Set([
  ...git('diff', '--name-only', baseline),
  ...git('ls-files', '--others', '--exclude-standard'),
])
function owner(file) {
  if (policy.overrides[file]) return policy.overrides[file]
  return Object.entries(policy.owners)
    .flatMap(([role, paths]) =>
      paths
        .filter(
          (path) =>
            file === path || (path.endsWith('/') && file.startsWith(path)),
        )
        .map((path) => ({ role, path })),
    )
    .sort((a, b) => b.path.length - a.path.length)[0]?.role
}
const invalid = [...files].filter((file) => owner(file) !== 'A')
if (invalid.length) {
  console.error('Non-A changes:', invalid)
  process.exitCode = 1
} else
  console.log(
    `PASS: ${files.size} changed/untracked files are owned by A; B/C/D and team unchanged.`,
  )
