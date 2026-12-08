// Owner D. The only writer of the single schema4 localStorage snapshot.
import { ERROR_CODES, STORAGE_KEY } from '../domain/constants.js'
import { fail, ok, validateDatabase } from '../domain/validation.js'

function getStorage() {
  const storage = globalThis.localStorage
  if (!storage) return null
  return storage
}

function isQuotaError(error) {
  return (
    error?.name === 'QuotaExceededError' ||
    error?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    error?.code === 22 ||
    error?.code === 1014
  )
}

/** Read-only escape hatch for damaged-snapshot recovery by the backup UI. */
export function readRawSnapshot() {
  const storage = getStorage()
  if (!storage) return fail(ERROR_CODES.STORAGE_UNAVAILABLE, '本机存储不可用')
  try {
    return ok(storage.getItem(STORAGE_KEY))
  } catch {
    return fail(ERROR_CODES.STORAGE_UNAVAILABLE, '本机存储读取失败')
  }
}

/** @returns {import('../domain/contracts').Result<import('../domain/contracts').Database|null>} */
export function load() {
  const rawResult = readRawSnapshot()
  if (!rawResult.ok) return rawResult
  const raw = rawResult.value
  if (raw === null || raw === undefined) return ok(null)
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return fail(
      ERROR_CODES.CORRUPTED_DATA,
      '本机记录解析失败，原始内容已保留，请先导出备份再处理',
    )
  }
  const validated = validateDatabase(parsed)
  if (!validated.ok) {
    if (validated.error.code === ERROR_CODES.VERSION_UNSUPPORTED)
      return validated
    return fail(
      ERROR_CODES.CORRUPTED_DATA,
      '本机记录结构校验失败，原始内容已保留，请先导出备份再处理',
    )
  }
  return ok(validated.value)
}

function writeSnapshot(storage, serialized) {
  try {
    storage.setItem(STORAGE_KEY, serialized)
  } catch (error) {
    if (isQuotaError(error))
      return fail(
        ERROR_CODES.STORAGE_FULL,
        '本机存储空间不足，草稿未保存，请减少截图或导出备份后重试',
      )
    if (error?.name === 'SecurityError')
      return fail(ERROR_CODES.STORAGE_UNAVAILABLE, '浏览器拒绝写入本机存储')
    return fail(ERROR_CODES.STORAGE_UNAVAILABLE, '写入本机存储失败，数据未更改')
  }
  let written
  try {
    written = storage.getItem(STORAGE_KEY)
  } catch {
    // The write already succeeded; a failed verification is reported honestly.
    return fail(ERROR_CODES.STORAGE_UNAVAILABLE, '无法确认写入结果，请刷新核对')
  }
  if (written !== serialized)
    return fail(ERROR_CODES.INTERNAL_ERROR, '写入结果与预期不一致，请刷新核对')
  return ok(undefined)
}

/**
 * @param {import('../domain/contracts').Database} db
 * @param {number} expectedRevision
 */
export function save(db, expectedRevision) {
  const storage = getStorage()
  if (!storage) return fail(ERROR_CODES.STORAGE_UNAVAILABLE, '本机存储不可用')
  let raw
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return fail(ERROR_CODES.STORAGE_UNAVAILABLE, '本机存储读取失败')
  }
  if (raw !== null) {
    let current
    try {
      current = JSON.parse(raw)
    } catch {
      return fail(ERROR_CODES.CORRUPTED_DATA, '本机原始记录已损坏，未覆盖')
    }
    if (!Number.isSafeInteger(current?.revision))
      return fail(ERROR_CODES.CORRUPTED_DATA, '本机原始记录结构无效，未覆盖')
    if (current.revision !== expectedRevision)
      return fail(
        ERROR_CODES.STALE_REVISION,
        '记录已在其他位置更新，请刷新后重试',
      )
  } else if (expectedRevision !== 0) {
    return fail(ERROR_CODES.STALE_REVISION, '本机记录不存在，请重新载入后重试')
  }
  const validated = validateDatabase(db)
  if (!validated.ok) return validated
  let serialized
  try {
    serialized = JSON.stringify(validated.value)
  } catch {
    return fail(ERROR_CODES.INTERNAL_ERROR, '记录无法序列化')
  }
  return writeSnapshot(storage, serialized)
}

/**
 * Replace an observed damaged raw snapshot with a revalidated backup.
 * This path is used only by the confirmed import-recovery flow; ordinary
 * commands still go through save() and keep rejecting damaged storage.
 *
 * @param {import('../domain/contracts').Database} db
 * @param {string} expectedRaw
 */
export function saveValidatedRecovery(db, expectedRaw) {
  const storage = getStorage()
  if (!storage) return fail(ERROR_CODES.STORAGE_UNAVAILABLE, '本机存储不可用')
  let raw
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return fail(ERROR_CODES.STORAGE_UNAVAILABLE, '本机存储读取失败')
  }
  if (typeof expectedRaw !== 'string' || raw !== expectedRaw)
    return fail(
      ERROR_CODES.STALE_REVISION,
      '损坏记录已变化，请重新生成预览后恢复',
    )
  const validated = validateDatabase(db)
  if (!validated.ok) return validated
  let serialized
  try {
    serialized = JSON.stringify(validated.value)
  } catch {
    return fail(ERROR_CODES.INTERNAL_ERROR, '记录无法序列化')
  }
  return writeSnapshot(storage, serialized)
}
