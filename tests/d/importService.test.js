import { afterEach, describe, expect, it, vi } from 'vitest'
import { fixtureDb, jsonFile } from './fixture.js'
import {
  createImportPreview,
  resolveImportPreview,
} from '../../src/services/importService.js'

afterEach(() => vi.useRealTimers())

describe('import preview and migration', () => {
  it('previews a valid schema4 backup without writing and resolves it', async () => {
    const db = fixtureDb()
    const preview = await createImportPreview(jsonFile(db), db)
    expect(preview.ok).toBe(true)
    expect(preview.value.counts.questions).toBe(3)
    expect(preview.value.expectedRevision).toBe(0)
    expect(preview.value.excludedLegacyRecords).toEqual([])
    const resolved = resolveImportPreview(preview.value.previewId, 0)
    expect(resolved.ok).toBe(true)
    expect(resolved.value.questions[0].title).toBe(db.questions[0].title)
  })

  it('rejects stale previews, expired previews and unknown ids', async () => {
    const db = fixtureDb()
    const preview = await createImportPreview(jsonFile(db), db)
    expect(resolveImportPreview(preview.value.previewId, 4).error.code).toBe(
      'STALE_REVISION',
    )
    expect(resolveImportPreview('unknown', 0).error.code).toBe('NOT_FOUND')
    vi.useFakeTimers({ toFake: ['Date'] })
    const start = new Date('2026-12-02T02:00:00.000Z')
    vi.setSystemTime(start)
    const timed = await createImportPreview(jsonFile(db), db)
    expect(timed.ok).toBe(true)
    vi.setSystemTime(new Date(start.getTime() + 11 * 60 * 1000))
    const expired = resolveImportPreview(timed.value.previewId, 0)
    expect(expired.ok).toBe(false)
    expect(expired.error.code).toBe('VALIDATION_ERROR')
    expect(expired.error.message).toContain('10 分钟')
  })

  it('refuses oversized, invalid and unsupported files without consuming them', async () => {
    const db = fixtureDb()
    const big = new File(['x'.repeat(5 * 1024 * 1024 + 1)], 'big.json')
    const oversized = await createImportPreview(big, db)
    expect(oversized.error.code).toBe('VALIDATION_ERROR')
    const invalid = await createImportPreview(
      new File(['{oops'], 'bad.json'),
      db,
    )
    expect(invalid.error.code).toBe('VALIDATION_ERROR')
    const unsupported = await createImportPreview(
      jsonFile({ ...db, schemaVersion: 99 }),
      db,
    )
    expect(unsupported.error.code).toBe('VERSION_UNSUPPORTED')
  })

  it('merges schema3复盘 fields into one note without truncation', async () => {
    const db = fixtureDb()
    db.schemaVersion = 3
    db.questions[0].summary = '知识要点'
    db.questions[0].source = '课堂练习'
    db.questions[0].errorType = 'boundary'
    const preview = await createImportPreview(jsonFile(db), db)
    expect(preview.ok).toBe(true)
    const resolved = resolveImportPreview(preview.value.previewId, 0)
    expect(resolved.value.questions[0].note).toBe(
      `${db.questions[0].note}\n\n知识总结：\n知识要点\n\n来源：课堂练习\n\n原错误类型：boundary`,
    )
    expect(resolved.value.schemaVersion).toBe(4)
  })

  it('blocks an oversized merged note instead of truncating it', async () => {
    const db = fixtureDb()
    db.schemaVersion = 3
    db.questions[0].summary = 'x'.repeat(10001)
    const result = await createImportPreview(jsonFile(db), db)
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('VALIDATION_ERROR')
    expect(result.error.message).toContain('未截断')
  })

  it('excludes legacy choice records from schema3 previews', async () => {
    const db = fixtureDb()
    db.schemaVersion = 3
    db.practiceLogs[0].isCorrect = true
    const preview = await createImportPreview(jsonFile(db), db)
    expect(preview.ok).toBe(true)
    expect(preview.value.counts.practiceLogs).toBe(2)
    expect(preview.value.excludedLegacyRecords.length).toBe(1)
    const resolved = resolveImportPreview(preview.value.previewId, 0)
    expect(
      resolved.value.practiceLogs.every((log) => log.isCorrect === null),
    ).toBe(true)
  })

  it('maps schema1 topic names to tag ids and excludes legacy choice records', async () => {
    const prototype = {
      schemaVersion: 1,
      courses: [{ id: 'course-ds', name: '数据结构' }],
      chapters: [{ id: 'ch-search', courseId: 'course-ds', name: '查找' }],
      tagCatalog: [{ name: '二分查找' }],
      questions: [
        {
          id: 'old-q-1',
          title: '旧原型二分题',
          chapterId: 'ch-search',
          topicIds: ['二分查找', '边界条件'],
          correctCode: 'return mid;',
          reason: '旧错因',
          description: '查找目标',
          mastery: 'mastered',
          nextReviewDate: '2026-12-01',
        },
      ],
      reviewLogs: [
        {
          id: 'old-review-1',
          sessionId: 'old-session',
          questionId: 'old-q-1',
          reviewedAt: '2026-11-30T04:00:00.000Z',
          rating: 'mastered',
          answerDraft: '',
        },
      ],
      practiceLogs: [
        {
          id: 'old-practice-1',
          attemptId: 'old-attempt',
          sessionId: 'old-session',
          exerciseId: 'old-ex',
          isCorrect: true,
          submittedCode: 'A',
        },
      ],
    }
    const preview = await createImportPreview(jsonFile(prototype), fixtureDb())
    expect(preview.ok).toBe(true)
    expect(preview.value.warnings.join('')).toContain('已排除')
    expect(preview.value.excludedLegacyRecords).toHaveLength(2)
    const resolved = resolveImportPreview(preview.value.previewId, 0)
    expect(resolved.ok).toBe(true)
    expect(resolved.value.questions[0].nextReviewDate).toBeNull()
    expect(resolved.value.questions[0].tagIds).toHaveLength(2)
    expect(resolved.value.questions[0].note).toContain('旧错因')
    expect(resolved.value.reviewLogs).toHaveLength(0)
    expect(resolved.value.practiceLogs).toHaveLength(0)
  })
})
