import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addCalendarDays,
  dayFromStamp,
  isValidDay,
  localDay,
} from '../../src/domain/dates.js'

afterEach(() => vi.useRealTimers())

describe('calendar-day helpers', () => {
  it('uses local calendar fields for an injected Date', () => {
    const now = new Date(2026, 11, 2, 23, 30, 0)
    expect(localDay(now)).toBe('2026-12-02')
  })

  it('crosses month, year and leap-day boundaries', () => {
    expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addCalendarDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addCalendarDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addCalendarDays('2024-02-28', 2)).toBe('2024-03-01')
    expect(addCalendarDays('2023-02-28', 1)).toBe('2023-03-01')
  })

  it('rejects impossible calendar days and non-integer offsets', () => {
    expect(isValidDay('2026-02-30')).toBe(false)
    expect(isValidDay('2026-13-01')).toBe(false)
    expect(() => addCalendarDays('2026-12-02', 1.5)).toThrow()
  })

  it('derives the local day from an ISO timestamp without Date.parse of the day string', () => {
    const stamp = '2026-12-02T02:00:00.000Z'
    const expected = localDay(new Date(stamp))
    expect(dayFromStamp(stamp)).toBe(expected)
    expect(() => dayFromStamp('2026-12-02')).toThrow()
  })

  it('honours a frozen clock rather than the real today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0))
    expect(localDay(new Date())).toBe('2026-01-01')
  })
})
