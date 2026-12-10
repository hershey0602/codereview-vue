import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { mount, flushPromises } from '@vue/test-utils'
import { readFileSync, existsSync } from 'node:fs'
import { routes } from '../../src/router/index.js'
import App from '../../src/App.vue'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { useNotebookStore } from '../../src/stores/notebook.js'
import { useReviewStore } from '../../src/stores/review.js'
import { usePracticeStore } from '../../src/stores/practice.js'
import { commandHandlers } from '../../src/domain/commands/index.js'
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
function expectRejected(result) {
  expect(result).toMatchObject({
    ok: false,
    error: {
      code: expect.stringMatching(
        /^(INTERNAL_ERROR|NOT_FOUND|VALIDATION_ERROR)$/,
      ),
      message: expect.any(String),
      retryable: expect.any(Boolean),
    },
  })
  expect(result.error.message.trim()).not.toBe('')
}
beforeEach(() => setActivePinia(createPinia()))
describe('shared baseline contracts and data safety', () => {
  it('provides every manifest file and runtime registry export', async () => {
    const base = 'team/07_冻结接口与联调/'
    for (const file of readJson(base + 'BOOTSTRAP_MANIFEST.json')
      .required_files)
      expect(existsSync(file), file).toBe(true)
    const modules = import.meta.glob('/src/**/*.js')
    for (const e of readJson(base + 'API_REGISTRY.json').exports) {
      const module = await modules['/' + e.file]()
      expect(module[e.export], e.file + ':' + e.export).toBeDefined()
    }
  })
  it('keeps the schema4 fixture deeply readonly, shared, and detached from seed', () => {
    const workspace = useWorkspaceStore(),
      notebook = useNotebookStore()
    expect(workspace.ready).toBe(false)
    expect(workspace.initialize().ok).toBe(true)
    expect(workspace.ready).toBe(true)
    expect(workspace.db).toEqual(
      readJson('team/07_冻结接口与联调/fixture.schema4.json'),
    )
    expect(notebook.questionById('q-binary-01')).toBe(workspace.db.questions[0])
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    workspace.db.questions[0].title = 'mutation'
    expect(workspace.db.questions[0].title).toBe('二分查找边界更新遗漏')
    warn.mockRestore()
  })
  it('rejects invalid writes without changing database, revision, sessions or browser storage', async () => {
    const workspace = useWorkspaceStore(),
      notebook = useNotebookStore(),
      review = useReviewStore(),
      practice = usePracticeStore()
    workspace.initialize()
    const before = JSON.stringify(workspace.db),
      save = vi.spyOn(Storage.prototype, 'setItem')
    const revisionBefore = workspace.revision
    expectRejected(
      await workspace.execute('review.submit', {}, { expectedRevision: 0 }),
    )
    expectRejected(await workspace.replaceFromImport('missing-preview'))
    for (const method of [
      'createQuestion',
      'updateQuestion',
      'deleteQuestion',
      'setFavorite',
      'createCourse',
      'createChapter',
      'createTag',
      'renameDirectory',
      'deleteDirectory',
    ])
      expectRejected(await notebook[method]())
    for (const store of [review, practice])
      expectRejected(await store.submitStatus())
    expectRejected(
      review.startSession({ mode: 'single', questionId: 'missing-question' }),
    )
    expectRejected(practice.startAttempt({ exerciseId: 'missing-exercise' }))
    expect(review.session).toBe(null)
    expect(practice.attempt).toBe(null)
    for (const handler of Object.values(commandHandlers)) {
      const draft = structuredClone(JSON.parse(before))
      expectRejected(handler(draft, {}, {}))
      expect(JSON.stringify(draft)).toBe(before)
    }
    expect(Object.keys(commandHandlers)).toHaveLength(10)
    expect(JSON.stringify(workspace.db)).toBe(before)
    expect(workspace.revision).toBe(revisionBefore)
    expect(save).not.toHaveBeenCalled()
    save.mockRestore()
  })
  it('resolves new before dynamic IDs and handles the five menus and 404', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    expect(router.resolve('/notebook/new').name).toBe('question-create')
    expect(router.resolve('/notebook/q-binary-01/edit').name).toBe(
      'question-edit',
    )
    expect(router.resolve('/notebook/q-binary-01').name).toBe('question-detail')
    const pinia = createPinia()
    useWorkspaceStore(pinia).initialize()
    await router.push('/')
    const wrapper = mount(App, { global: { plugins: [pinia, router] } })
    expect(wrapper.get('[role="status"]').text()).toContain('演示数据')
    expect(wrapper.get('nav[aria-label="主导航"]').findAll('a')).toHaveLength(5)
    for (const [path, title] of [
      ['/', '错题不是终点，理解才是下一站。'],
      ['/notebook', '我的错题本'],
      ['/review', '开始复习'],
      ['/practice', '强化训练'],
      ['/analytics', '学习分析'],
      ['/missing', '页面不存在'],
      ['/notebook/no-such-id', '题目不存在或已删除'],
    ]) {
      await router.push(path)
      await flushPromises()
      expect(wrapper.get('h1').text()).toBe(title)
    }
    await router.push('/notebook/new')
    await flushPromises()
    const form = wrapper.find('main form')
    if (form.exists()) {
      await form.trigger('submit')
      await flushPromises()
      expect(wrapper.get('#notebook-title').attributes('aria-invalid')).toBe(
        'true',
      )
      expect(wrapper.get('#notebook-chapter').attributes('aria-invalid')).toBe(
        'true',
      )
      expect(router.currentRoute.value.name).toBe('question-create')
    } else {
      await wrapper.get('main button').trigger('click')
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toBe('真实数据层尚未接入')
    }
    wrapper.unmount()
  })
  it('preserves registered component props and events', async () => {
    const modules = import.meta.glob('/src/components/**/*.vue', {
      eager: true,
    })
    for (const component of readJson(
      'team/07_冻结接口与联调/COMPONENT_REGISTRY.json',
    ).components) {
      const definition = modules['/' + component.file].default
      for (const prop of component.props)
        expect(Object.keys(definition.props)).toContain(prop.split(':')[0])
      expect(definition.emits).toEqual(
        component.emits.map((e) => e.split('(')[0]),
      )
    }
  })
})
