// Owner D. Parse, migrate and cache validated import previews; never writes the db.
import {
  ERROR_CODES,
  IMPORT_PREVIEW_TTL_MS,
  MAX_IMPORT_BYTES,
  SCHEMA_VERSION,
} from '../domain/constants.js'
import { deepClone, fail, ok, validateDatabase } from '../domain/validation.js'
import { importPrototypeV1, migrateSchema3 } from './migration.js'
import { loadBuiltinSeed } from './exerciseRepository.js'
import { restoreCatalog } from './restoreCatalog.js'

const previews = new Map()

function nextId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `preview-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

async function readFileText(file) {
  if (typeof file?.text === 'function') return file.text()
  if (typeof FileReader === 'undefined')
    throw new Error('当前环境不支持读取文件')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}

function countsOf(database) {
  return {
    courses: database.courses.length,
    chapters: database.chapters.length,
    tags: database.tags.length,
    questions: database.questions.length,
    reviewLogs: database.reviewLogs.length,
    exercises: database.exercises.length,
    practiceLogs: database.practiceLogs.length,
  }
}

/**
 * @param {File} file
 * @param {import('../domain/contracts').Database} currentDb
 * @returns {Promise<import('../domain/contracts').Result<import('../domain/contracts').ImportPreview>>}
 */
export async function createImportPreview(file, currentDb) {
  if (!file || typeof file.size !== 'number')
    return fail(ERROR_CODES.VALIDATION_ERROR, '请选择 JSON 备份文件')
  if (file.size > MAX_IMPORT_BYTES)
    return fail(
      ERROR_CODES.VALIDATION_ERROR,
      '备份文件超过 5 MiB，已保留原文件且未更改当前数据',
    )
  let text
  try {
    text = await readFileText(file)
  } catch {
    return fail(ERROR_CODES.VALIDATION_ERROR, '无法读取文件内容，原文件未更改')
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return fail(ERROR_CODES.VALIDATION_ERROR, '备份文件不是合法 JSON')
  }
  let database, warnings, excludedLegacyRecords
  if (raw?.schemaVersion === SCHEMA_VERSION) {
    const validated = validateDatabase(raw)
    if (!validated.ok) return validated
    database = validated.value
    warnings = []
    excludedLegacyRecords = []
  } else if (raw?.schemaVersion === 3) {
    const migrated = migrateSchema3(raw, new Date())
    if (!migrated.ok) return migrated
    database = migrated.value.database
    warnings = migrated.value.warnings
    excludedLegacyRecords = migrated.value.excludedLegacyRecords
  } else if (raw?.schemaVersion === 1) {
    const migrated = await importPrototypeV1(raw, new Date())
    if (!migrated.ok) return migrated
    database = migrated.value.database
    warnings = migrated.value.warnings
    excludedLegacyRecords = migrated.value.excludedLegacyRecords
  } else {
    return fail(
      ERROR_CODES.VERSION_UNSUPPORTED,
      `不支持的备份版本：${raw?.schemaVersion ?? '未知'}`,
    )
  }
  // Older backups can lack the shared catalog needed by the local practice bank.
  // Show additions in the preview; retain the backup unchanged on conflicts.
  const seed = loadBuiltinSeed()
  if (!seed.ok) return seed
  const missing = ['courses', 'chapters', 'tags'].some((kind) =>
    seed.value[kind].some(
      (item) =>
        !database[kind].some(
          (entry) =>
            entry.id === item.id &&
            entry.name === item.name &&
            (kind !== 'chapters' || entry.courseId === item.courseId),
        ),
    ),
  )
  if (missing) {
    const augmented = deepClone(database)
    let conflict = false
    for (const kind of ['courses', 'chapters', 'tags']) {
      for (const item of seed.value[kind]) {
        const existing = augmented[kind].find((entry) => entry.id === item.id)
        if (existing) {
          if (
            existing.name !== item.name ||
            (kind === 'chapters' && existing.courseId !== item.courseId)
          )
            conflict = true
        } else {
          augmented[kind].push(deepClone(item))
        }
      }
    }
    const checked = validateDatabase(augmented)
    if (conflict || !checked.ok) {
      const repaired = restoreCatalog(database, seed.value)
      if (!repaired.ok) return repaired
      database = repaired.value
      warnings.push(
        '备份目录与内置题库存在冲突，恢复时将保留原记录并补充适用的训练题库。',
      )
    } else {
      database = checked.value
      warnings.push(
        '此备份缺少内置训练题库的目录，恢复时将补充缺失的课程、章节和标签。',
      )
    }
  }
  const preview = {
    previewId: nextId(),
    expectedRevision: currentDb?.revision ?? 0,
    schemaVersion: SCHEMA_VERSION,
    counts: countsOf(database),
    warnings,
    excludedLegacyRecords,
  }
  previews.set(preview.previewId, {
    database: deepClone(database),
    expectedRevision: preview.expectedRevision,
    createdAt: Date.now(),
  })
  return ok(preview)
}

/**
 * @param {string} previewId
 * @param {number} revision
 * @returns {import('../domain/contracts').Result<import('../domain/contracts').Database>}
 */
export function resolveImportPreview(previewId, revision) {
  const entry = previews.get(previewId)
  if (!entry) return fail(ERROR_CODES.NOT_FOUND, '预览不存在，请重新选择文件')
  if (Date.now() - entry.createdAt > IMPORT_PREVIEW_TTL_MS) {
    previews.delete(previewId)
    return fail(
      ERROR_CODES.VALIDATION_ERROR,
      '预览已超过 10 分钟，请重新选择文件',
    )
  }
  if (entry.expectedRevision !== revision)
    return fail(
      ERROR_CODES.STALE_REVISION,
      '生成预览后数据发生变化，请重新选择文件生成预览',
    )
  const validated = validateDatabase(entry.database)
  if (!validated.ok) return validated
  return ok(deepClone(validated.value))
}
