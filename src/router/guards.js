import { nextTick } from 'vue'
import { useUiStore } from '../stores/ui.js'
import { useWorkspaceStore } from '../stores/workspace.js'
import {
  parseNotebookQuery,
  serializeNotebookFilter,
} from '../domain/query/notebook.js'
import {
  parseReviewQuery,
  parsePracticeQuery,
} from '../domain/query/session.js'
import { parseAnalysisQuery } from '../domain/query/analysis.js'
const queryString = (object) =>
  Object.fromEntries(
    Object.entries(object)
      .filter(([, value]) => value != null && value !== '')
      .map(([key, value]) => [key, String(value)]),
  )
function sameQuery(left, right) {
  const stable = (value) =>
    JSON.stringify(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
  return stable(left) === stable(right)
}
export function installRouterGuards(router) {
  router.beforeEach((to) => {
    const workspace = useWorkspaceStore(),
      ui = useUiStore(),
      catalog = workspace.db
    let query = {},
      warnings = []
    try {
      if (to.name === 'dashboard') {
        if (typeof to.query.q === 'string') {
          query.q = [...to.query.q].slice(0, 100).join('')
          if (query.q !== to.query.q) warnings.push('搜索内容最多 100 字')
        } else if (to.query.q != null) warnings.push('搜索参数无效')
      } else if (to.name === 'notebook') {
        const result = parseNotebookQuery(to.query, catalog)
        query = serializeNotebookFilter(result.filter)
        warnings = result.warnings
      } else if (to.name === 'review') {
        const result = parseReviewQuery(to.query, catalog)
        query = queryString(result.start)
        warnings = result.warnings
      } else if (to.name === 'practice') {
        const { warnings: issues, ...result } = parsePracticeQuery(
          to.query,
          catalog,
        )
        query = queryString(result)
        warnings = issues
      } else if (to.name === 'analytics') {
        const result = parseAnalysisQuery(to.query, catalog)
        query = queryString(result.filter)
        warnings = result.warnings
      } else if (to.name === 'question-create' || to.name === 'question-edit') {
        const chapterId = to.query.chapterId
        if (
          to.name === 'question-create' &&
          typeof chapterId === 'string' &&
          catalog.chapters.some((ch) => ch.id === chapterId)
        )
          query.chapterId = chapterId
        else if (chapterId != null) warnings.push('章节参数无效，已移除')
        const back = to.query.returnTo
        if (
          typeof back === 'string' &&
          back.startsWith('/') &&
          !back.startsWith('//') &&
          ['dashboard', 'notebook', 'question-detail'].includes(
            router.resolve(back).name,
          ) &&
          !/[\r\n\\]/.test(back)
        )
          query.returnTo = back
        else if (back != null) warnings.push('返回地址无效，已移除')
      }
    } catch {
      if (Object.keys(to.query).length)
        warnings.push('暂时无法应用筛选，请稍后重试。')
      query = {}
    }
    for (const message of new Set(warnings))
      ui.notify({ level: 'error', message })
    if (!sameQuery(to.query, query))
      return {
        name: to.name,
        params: to.params,
        query,
        hash: to.hash,
        replace: true,
      }
  })
  router.afterEach(async (to, from, failure) => {
    if (failure) return
    document.title = `${to.meta.title} · CodeReview`
    if (to.path === from.path && from.matched.length) return
    useUiStore().navOpen = false
    await nextTick()
    if (router.currentRoute.value.path !== to.path) return
    document.querySelector('main h1')?.focus({ preventScroll: true })
  })
}
