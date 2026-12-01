import { createImportPreview } from './importService.js'
/** @type {import('../domain/ports').ServicesPort['exportDb']} */
export function exportDb(db) {
  const data = Object.fromEntries(
    [
      'schemaVersion',
      'revision',
      'courses',
      'chapters',
      'tags',
      'questions',
      'reviewLogs',
      'exercises',
      'practiceLogs',
      'settings',
    ].map((key) => [key, db[key]]),
  )
  const now = new Date(),
    day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return {
    blob: new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json;charset=utf-8',
    }),
    fileName: `codereview-backup-${day}.json`,
  }
}
/** @type {import('../domain/ports').ServicesPort['prepareImport']} */
export async function prepareImport(file, currentDb) {
  return createImportPreview(file, currentDb)
}
