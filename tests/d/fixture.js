import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function fixtureDb() {
  const path = resolve(
    process.cwd(),
    'team/07_冻结接口与联调/fixture.schema4.json',
  )
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function jsonFile(value, name = 'backup.json') {
  return new File([JSON.stringify(value)], name, { type: 'application/json' })
}

export const TODAY = '2026-12-02'
