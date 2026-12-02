import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fixtureDb } from './fixture.js'
import { STORAGE_KEY } from '../../src/domain/constants.js'
import { load, readRawSnapshot, save } from '../../src/services/persistence.js'

describe('persistence', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })
  afterEach(() => vi.restoreAllMocks())

  it('treats a missing key as an empty database and keeps the key absent', () => {
    expect(load()).toEqual({ ok: true, value: null })
    expect(readRawSnapshot().value).toBeNull()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('saves and reloads a validated snapshot', () => {
    const db = fixtureDb()
    expect(save(db, db.revision).ok).toBe(true)
    const loaded = load()
    expect(loaded.ok).toBe(true)
    expect(loaded.value.revision).toBe(0)
    expect(loaded.value.questions).toHaveLength(3)
  })

  it('refuses a stale revision without writing', () => {
    const db = fixtureDb()
    expect(save(db, 0).ok).toBe(true)
    const externallyChanged = { ...db, revision: 3 }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(externallyChanged))
    const result = save({ ...externallyChanged, revision: 4 }, 0)
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STALE_REVISION')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).revision).toBe(3)
  })

  it('preserves corrupt raw text and never resets it', () => {
    localStorage.setItem(STORAGE_KEY, '{broken json')
    const result = load()
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('CORRUPTED_DATA')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{broken json')
    expect(readRawSnapshot().value).toBe('{broken json')
  })

  it('maps quota failures to STORAGE_FULL and keeps the old value', () => {
    const db = fixtureDb()
    expect(save(db, 0).ok).toBe(true)
    const before = localStorage.getItem(STORAGE_KEY)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      const error = new Error('quota')
      error.name = 'QuotaExceededError'
      throw error
    })
    const result = save({ ...db, revision: 1 }, 0)
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STORAGE_FULL')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('reports unavailable storage instead of pretending success', () => {
    vi.stubGlobal('localStorage', undefined)
    const result = save(fixtureDb(), 0)
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('STORAGE_UNAVAILABLE')
    vi.unstubAllGlobals()
  })
})
