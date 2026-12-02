// Owner D. Calendar-day helpers; all dates are local natural days (YYYY-MM-DD).
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const STAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/

function pad(value) {
  return String(value).padStart(2, '0')
}

/** @param {Date} now */
export function localDay(now) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime()))
    throw new TypeError('localDay 需要有效的 Date')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function isValidDay(value) {
  if (typeof value !== 'string') return false
  const match = DAY_PATTERN.exec(value)
  if (!match) return false
  const year = Number(match[1]),
    month = Number(match[2]),
    day = Number(match[3])
  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

/**
 * Calendar arithmetic: never adds a fixed 86400000 ms, so leap days and DST
 * keep the requested natural day.
 * @param {string} day
 * @param {number} n
 */
export function addCalendarDays(day, n) {
  if (!isValidDay(day)) throw new TypeError('addCalendarDays 需要合法 Day')
  if (!Number.isSafeInteger(n)) throw new TypeError('天数必须为安全整数')
  const [year, month, date] = day.split('-').map(Number)
  return localDay(new Date(year, month - 1, date + n))
}

export function dayFromStamp(stamp) {
  if (typeof stamp !== 'string' || !STAMP_PATTERN.test(stamp))
    throw new TypeError('dayFromStamp 需要 ISO UTC 时间戳')
  return localDay(new Date(stamp))
}

export function compareDay(a, b) {
  return a < b ? -1 : a > b ? 1 : 0
}

export function dayRange(startDay, endDay) {
  const result = []
  let cursor = startDay
  // Guard against malformed input producing an unbounded loop.
  for (let i = 0; i < 20000 && compareDay(cursor, endDay) <= 0; i++) {
    result.push(cursor)
    cursor = addCalendarDays(cursor, 1)
  }
  return result
}

export function isStamp(value) {
  return (
    typeof value === 'string' &&
    STAMP_PATTERN.test(value) &&
    !Number.isNaN(new Date(value).getTime())
  )
}
