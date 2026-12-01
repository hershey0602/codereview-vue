// Install at repository root/scripts. Static guard, not a substitute for runtime tests.
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
const root = process.cwd(),
  dir = resolve(root, 'team/07_冻结接口与联调')
const read = (p) => readFileSync(p, 'utf8')
const lock = JSON.parse(read(resolve(dir, 'CONTRACT_LOCK.json')))
let failed = false
function check(ok, name) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`)
  if (!ok) failed = true
}
for (const item of lock.files) {
  const p = resolve(root, item.path)
  check(
    existsSync(p) &&
      createHash('sha256').update(readFileSync(p)).digest('hex') ===
        item.sha256,
    `frozen ${item.path}`,
  )
}
for (const [source, target] of [
  ['domain-contracts.d.ts', 'src/domain/domain-contracts.d.ts'],
  ['contracts.d.ts', 'src/domain/contracts.d.ts'],
  ['ports.d.ts', 'src/domain/ports.d.ts'],
]) {
  const targetPath = resolve(root, target)
  check(
    existsSync(targetPath) && read(targetPath) === read(resolve(dir, source)),
    `type source matches ${target}`,
  )
}
const registry = JSON.parse(read(resolve(dir, 'API_REGISTRY.json')))
for (const e of registry.exports) {
  const p = resolve(root, e.file)
  if (!existsSync(p)) {
    check(false, `missing ${e.file}`)
    continue
  }
  if (!/^[A-Za-z_$][\w$]*$/.test(e.export)) {
    check(false, `invalid export name ${e.export}`)
    continue
  }
  const content = read(p)
  const declaration = new RegExp(
    String.raw`export\s+(?:(?:async|default)\s+)?(?:const|let|var|function|class)\s+${e.export}\b`,
  )
  const reexport = new RegExp(
    String.raw`export\s*\{[^}]*\b${e.export}\b[^}]*\}`,
  )
  check(
    declaration.test(content) || reexport.test(content),
    `${e.file} exports ${e.export}`,
  )
}

const fixture = JSON.parse(read(resolve(dir, 'fixture.schema4.json')))
check(fixture.schemaVersion === 4, 'schema version 4')
const knownChapters = new Set(fixture.chapters.map((x) => x.id)),
  knownTags = new Set(fixture.tags.map((x) => x.id))
for (const q of fixture.questions) {
  check(
    knownChapters.has(q.chapterId) && q.tagIds.every((x) => knownTags.has(x)),
    `fixture reference ${q.id}`,
  )
  check(
    (q.mastery === 'mastered') === (q.nextReviewDate === null),
    `mastery/date ${q.id}`,
  )
  check(
    !['errorType', 'summary', 'source'].some((x) => Object.hasOwn(q, x)),
    `single note ${q.id}`,
  )
}
if (failed) {
  console.error(
    'Contract guard failed. Repair missing exports or use an approved versioned contract change.',
  )
  process.exit(1)
}
console.log(
  'Static contracts passed. Function signatures, behavior and UI still require review/tests.',
)
