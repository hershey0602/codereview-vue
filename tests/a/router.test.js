import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { installRouterGuards } from '../../src/router/guards.js'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { useUiStore } from '../../src/stores/ui.js'
import {
  parseNotebookQuery,
  serializeNotebookFilter,
} from '../../src/domain/query/notebook.js'
import {
  parseReviewQuery,
  parsePracticeQuery,
} from '../../src/domain/query/session.js'
import { parseAnalysisQuery } from '../../src/domain/query/analysis.js'
vi.mock('../../src/domain/query/notebook.js', () => ({
  parseNotebookQuery: vi.fn(),
  serializeNotebookFilter: vi.fn(),
}))
vi.mock('../../src/domain/query/session.js', () => ({
  parseReviewQuery: vi.fn(),
  parsePracticeQuery: vi.fn(),
}))
vi.mock('../../src/domain/query/analysis.js', () => ({
  parseAnalysisQuery: vi.fn(),
}))
beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  useWorkspaceStore().initialize('demo')
  vi.clearAllMocks()
  parseNotebookQuery.mockImplementation((query) => ({
    filter: query,
    warnings: [],
  }))
  serializeNotebookFilter.mockImplementation((filter) => filter)
  parseReviewQuery.mockImplementation((query) => ({
    start: query,
    warnings: [],
  }))
  parsePracticeQuery.mockImplementation((query) => ({ ...query, warnings: [] }))
  parseAnalysisQuery.mockImplementation((query) => ({
    filter: query,
    warnings: [],
  }))
})
function makeRouter() {
  const routes = [
    ['/', 'dashboard'],
    ['/notebook', 'notebook'],
    ['/notebook/new', 'question-create'],
    ['/notebook/:questionId', 'question-detail'],
    ['/notebook/:questionId/edit', 'question-edit'],
    ['/review', 'review'],
    ['/practice', 'practice'],
    ['/analytics', 'analytics'],
  ].map(([path, name]) => ({
    path,
    name,
    component: { template: '<h1>test</h1>' },
    meta: { title: name },
  }))
  const router = createRouter({ history: createMemoryHistory(), routes })
  installRouterGuards(router)
  return router
}
afterEach(() => {
  document.body.replaceChildren()
  localStorage.clear()
})
describe('public routing assembly', () => {
  it('keeps focus and selection during query-only search but focuses real page changes', async () => {
    document.body.innerHTML =
      '<main><h1 tabindex="-1">Page</h1><input aria-label="搜索" /></main>'
    const router = makeRouter()
    await router.push('/')
    await nextTick()
    const input = document.querySelector('input'),
      heading = document.querySelector('h1')
    input.focus()
    input.value = 'ab'
    input.setSelectionRange(1, 1)
    await router.replace('/?q=a')
    await nextTick()
    expect(document.activeElement).toBe(input)
    expect(input.selectionStart).toBe(1)
    await router.replace('/?q=ab')
    await nextTick()
    expect(document.activeElement).toBe(input)
    await router.push('/notebook')
    await nextTick()
    expect(document.activeElement).toBe(heading)
    input.focus()
    await router.push('/notebook/q-binary-01')
    await nextTick()
    expect(document.activeElement).toBe(heading)
  })
  it('keeps focus when navigation is cancelled', async () => {
    document.body.innerHTML =
      '<main><h1 tabindex="-1">Page</h1><input /></main>'
    const router = makeRouter()
    await router.push('/')
    await nextTick()
    const input = document.querySelector('input')
    input.focus()
    router.beforeEach((to) => (to.name === 'notebook' ? false : undefined))
    await router.push('/notebook')
    await nextTick()
    expect(document.activeElement).toBe(input)
  })
  it('validates dashboard search without forwarding unknown or sensitive fields', async () => {
    const router = makeRouter()
    await router.push({
      name: 'dashboard',
      query: { q: '查找'.repeat(80), code: 'secret' },
    })
    expect([...router.currentRoute.value.query.q]).toHaveLength(100)
    expect(router.currentRoute.value.query.code).toBeUndefined()
    expect(useUiStore().toasts).toHaveLength(1)
  })
  it('delegates each module query to its owner and preserves stable IDs', async () => {
    const router = makeRouter()
    await router.push('/notebook?chapterId=ch-search')
    expect(parseNotebookQuery).toHaveBeenCalled()
    expect(router.currentRoute.value.query.chapterId).toBe('ch-search')
    await router.push('/review?mode=single&questionId=q-binary-01')
    expect(parseReviewQuery).toHaveBeenCalled()
    await router.push('/practice?mode=tag&tagId=tag-binary')
    expect(parsePracticeQuery).toHaveBeenCalled()
    await router.push('/analytics?range=7d')
    expect(parseAnalysisQuery).toHaveBeenCalled()
  })
  it('rejects external returnTo and invalid prefilled chapter', async () => {
    const router = makeRouter()
    await router.push(
      '/notebook/new?returnTo=https://example.com&chapterId=missing',
    )
    expect(router.currentRoute.value.query).toEqual({})
    await router.push('/notebook/new?returnTo=/notebook&chapterId=ch-search')
    expect(router.currentRoute.value.query).toEqual({
      returnTo: '/notebook',
      chapterId: 'ch-search',
    })
  })
  it('removes invalid query once and keeps the page accessible when a dependency throws', async () => {
    parseNotebookQuery.mockImplementation(() => {
      throw Error('not implemented')
    })
    const router = makeRouter()
    await router.push('/notebook?chapterId=ch-search')
    expect(router.currentRoute.value.name).toBe('notebook')
    expect(router.currentRoute.value.query).toEqual({})
    expect(useUiStore().toasts).toHaveLength(1)
  })
})
