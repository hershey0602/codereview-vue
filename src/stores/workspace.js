// Owner D. The single persistent data root and transaction coordinator.
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import demoFixture from '../data/demoDb.json'
import { commandHandlers } from '../domain/commands/index.js'
import {
  ERROR_CODES,
  STORAGE_KEY,
  createEmptyDatabase,
} from '../domain/constants.js'
import { addCalendarDays, localDay } from '../domain/dates.js'
import {
  deepClone,
  fail,
  ok,
  stableStringify,
  validateDatabase,
} from '../domain/validation.js'
import { resolveImportPreview } from '../services/importService.js'
import { loadBuiltinSeed } from '../services/exerciseRepository.js'
import {
  load,
  readRawSnapshot,
  save,
  saveValidatedRecovery,
} from '../services/persistence.js'

function nextId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `id-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function buildDemoDatabase(today) {
  const database = deepClone(demoFixture)
  const base = '2026-12-02'
  const offset = Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${base}T00:00:00Z`)) /
      86400000,
  )
  if (Number.isFinite(offset) && offset !== 0)
    for (const question of database.questions)
      if (question.nextReviewDate)
        question.nextReviewDate = addCalendarDays(
          question.nextReviewDate,
          offset,
        )
  database.revision = 0
  database.settings = { initialized: true, mode: 'demo' }
  return database
}

function samePayload(a, b, fields) {
  return fields.every(
    (field) => stableStringify(a[field]) === stableStringify(b[field]),
  )
}

/** @returns {import('../domain/ports').WorkspacePort} */
export const useWorkspaceStore = defineStore('workspace', () => {
  const db = ref(createEmptyDatabase())
  const ready = ref(false)
  const initializationError = ref(null)
  const importEpoch = ref(0)
  const externalChange = ref(false)
  const commandCache = new Map()
  let pending = Promise.resolve()
  // Raw damaged snapshot observed by initialize(); only a confirmed preview can replace it.
  let recoveryRaw = null

  if (
    typeof window !== 'undefined' &&
    typeof window.addEventListener === 'function'
  )
    window.addEventListener('storage', (event) => {
      if (event.key === STORAGE_KEY) externalChange.value = true
    })

  function initialize(mode) {
    if (mode !== undefined && !['demo', 'personal'].includes(mode))
      return fail(ERROR_CODES.VALIDATION_ERROR, '初始化模式无效')
    if (mode === undefined) {
      const result = load()
      if (result.ok && result.value) {
        db.value = result.value
        initializationError.value = null
        recoveryRaw = null
      } else if (result.ok) {
        db.value = createEmptyDatabase()
        initializationError.value = null
        recoveryRaw = null
      } else {
        db.value = createEmptyDatabase()
        initializationError.value = result.error
        // Any load failure with an observable raw snapshot is recoverable only
        // through a confirmed import preview. Keep the exact damaged string so
        // a concurrent overwrite can be detected before replacing it.
        const rawResult = readRawSnapshot()
        recoveryRaw =
          rawResult.ok && typeof rawResult.value === 'string'
            ? rawResult.value
            : null
      }
      ready.value = true
      externalChange.value = false
      commandCache.clear()
      return result.ok ? ok(db.value) : result
    }
    if (!ready.value) initialize()
    if (initializationError.value)
      return fail(
        initializationError.value.code,
        initializationError.value.message,
      )
    if (db.value.settings.initialized)
      return fail(
        ERROR_CODES.VALIDATION_ERROR,
        '学习空间已初始化，不能重复选择模式',
      )
    const builtin = mode === 'personal' ? loadBuiltinSeed() : null
    if (builtin && !builtin.ok) return builtin
    const next =
      mode === 'demo'
        ? buildDemoDatabase(localDay(new Date()))
        : {
            ...createEmptyDatabase(),
            ...builtin.value,
            settings: { initialized: true, mode: 'personal' },
          }
    const saved = save(next, next.revision)
    if (!saved.ok) return saved
    db.value = next
    initializationError.value = null
    externalChange.value = false
    recoveryRaw = null
    commandCache.clear()
    return ok(db.value)
  }

  function persistentDuplicate(type, payload) {
    if (type === 'review.submit') {
      const found = db.value.reviewLogs.find(
        (log) =>
          log.sessionId === payload.sessionId &&
          log.questionId === payload.questionId,
      )
      if (!found) return null
      if (!samePayload(payload, found, ['rating', 'answerCode']))
        return fail(
          ERROR_CODES.DUPLICATE_SUBMISSION,
          '同一复习会话已用不同负载提交过',
        )
      return ok({ data: found, revision: db.value.revision, changedIds: [] })
    }
    if (type === 'practice.submit') {
      const found = db.value.practiceLogs.find(
        (log) => log.attemptId === payload.attemptId,
      )
      if (!found) return null
      if (
        !samePayload(payload, found, [
          'sessionId',
          'submittedCode',
          'selfRating',
          'sourceQuestionId',
          'exerciseSnapshot',
        ])
      )
        return fail(
          ERROR_CODES.DUPLICATE_SUBMISSION,
          '同一训练尝试已用不同负载提交过',
        )
      return ok({ data: found, revision: db.value.revision, changedIds: [] })
    }
    return null
  }

  function verifyStorageRevision(expectedRevision) {
    const rawResult = readRawSnapshot()
    if (!rawResult.ok) return rawResult
    if (rawResult.value === null)
      return expectedRevision === 0
        ? null
        : fail(ERROR_CODES.STALE_REVISION, '本机记录不存在，请重新载入')
    let current
    try {
      current = JSON.parse(rawResult.value)
    } catch {
      return fail(ERROR_CODES.CORRUPTED_DATA, '本机原始记录已损坏，未覆盖')
    }
    if (current?.revision !== expectedRevision)
      return fail(ERROR_CODES.STALE_REVISION, '本机记录已变化，请刷新后重试')
    return null
  }

  function runExclusive(work) {
    const result = pending.then(work, work)
    pending = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }

  /** @type {import('../domain/ports').WorkspacePort['execute']} */
  function execute(type, payload, options) {
    return runExclusive(() => {
      const handler = commandHandlers[type]
      if (!handler)
        return fail(ERROR_CODES.INTERNAL_ERROR, `未实现的命令：${type}`)
      if (typeof payload?.commandId !== 'string' || payload.commandId === '')
        return fail(ERROR_CODES.VALIDATION_ERROR, '缺少 commandId', {
          fieldErrors: { commandId: '必填' },
        })
      const cached = commandCache.get(payload.commandId)
      if (cached) {
        if (cached.type !== type || cached.hash !== stableStringify(payload))
          return fail(
            ERROR_CODES.DUPLICATE_SUBMISSION,
            '同一 commandId 使用了不同负载',
          )
        return ok(cached.receipt)
      }
      const duplicate = persistentDuplicate(type, payload)
      if (duplicate) return duplicate
      const expected = options?.expectedRevision
      if (!Number.isSafeInteger(expected))
        return fail(ERROR_CODES.VALIDATION_ERROR, 'expectedRevision 无效')
      if (db.value.revision !== expected || externalChange.value)
        return fail(
          ERROR_CODES.STALE_REVISION,
          '数据已变化，请刷新或重新预览后重试',
        )
      const storageCheck = verifyStorageRevision(expected)
      if (storageCheck) return storageCheck
      const draft = deepClone(db.value)
      const now = new Date()
      const context = { today: localDay(now), now: now.toISOString(), nextId }
      let handled
      try {
        handled = handler(draft, payload, context)
      } catch {
        return fail(ERROR_CODES.INTERNAL_ERROR, '命令执行失败，数据未更改')
      }
      if (!handled.ok) return handled
      const validated = validateDatabase(draft)
      if (!validated.ok) return validated
      const nextDb = validated.value
      nextDb.revision = expected + 1
      const saved = save(nextDb, expected)
      if (!saved.ok) return saved
      db.value = nextDb
      const receipt = {
        data: handled.value.data,
        revision: nextDb.revision,
        changedIds: handled.value.changedIds ?? [],
      }
      commandCache.set(payload.commandId, {
        type,
        hash: stableStringify(payload),
        receipt,
      })
      return ok(receipt)
    })
  }

  async function replaceFromImport(previewId) {
    if (typeof previewId !== 'string' || previewId === '')
      return fail(ERROR_CODES.VALIDATION_ERROR, '缺少导入预览 ID')
    if (initializationError.value && recoveryRaw === null)
      return fail(
        initializationError.value.code,
        initializationError.value.message,
      )
    if (recoveryRaw === null) {
      const result = await execute(
        'import.replace',
        { previewId, commandId: nextId() },
        { expectedRevision: db.value.revision },
      )
      if (result.ok) importEpoch.value += 1
      return result
    }
    const observedRaw = recoveryRaw
    return runExclusive(() => {
      if (recoveryRaw !== observedRaw || externalChange.value)
        return fail(
          ERROR_CODES.STALE_REVISION,
          '损坏记录已变化，请重新选择文件生成预览',
        )
      const resolved = resolveImportPreview(previewId, db.value.revision)
      if (!resolved.ok) return resolved
      const nextDb = deepClone(resolved.value)
      nextDb.revision = db.value.revision + 1
      const validated = validateDatabase(nextDb)
      if (!validated.ok) return validated
      const saved = saveValidatedRecovery(validated.value, observedRaw)
      if (!saved.ok) return saved
      db.value = validated.value
      initializationError.value = null
      externalChange.value = false
      recoveryRaw = null
      commandCache.clear()
      importEpoch.value += 1
      return ok({
        data: { revision: validated.value.revision },
        revision: validated.value.revision,
        changedIds: [],
      })
    })
  }

  return {
    db,
    ready,
    initializationError,
    revision: computed(() => db.value.revision),
    importEpoch,
    externalChange,
    initialize,
    execute,
    replaceFromImport,
  }
})
