import { beforeEach, describe, expect, it, vi } from 'vitest'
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
  setActivePinia(createPinia())
  useWorkspaceStore().initialize()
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
describe('public routing assembly', () => {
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
