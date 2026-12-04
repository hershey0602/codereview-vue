// Owner D. Route query parsing for P06; never throws at the page boundary.
import { ANALYSIS_RANGES } from '../constants.js'

function first(value) {
  return Array.isArray(value) ? value[0] : value
}

/**
 * @param {Record<string, unknown>} query
 * @param {{courses: {id: string}[]}} catalog
 * @returns {{filter: import('../contracts').AnalysisFilter, warnings: string[]}}
 */
export function parseAnalysisQuery(query, catalog) {
  const warnings = []
  const requestedRange = first(query?.range)
  const range = ANALYSIS_RANGES.includes(requestedRange)
    ? requestedRange
    : '30d'
  if (requestedRange !== undefined && range !== requestedRange)
    warnings.push('时间范围无效，已使用近 30 天')
  const requestedCourse = first(query?.courseId)
  const courseId =
    typeof requestedCourse === 'string' &&
    catalog?.courses?.some((course) => course.id === requestedCourse)
      ? requestedCourse
      : null
  if (typeof requestedCourse === 'string' && requestedCourse && !courseId)
    warnings.push('课程不存在或已删除，已显示全部课程')
  return { filter: { courseId, range }, warnings }
}
