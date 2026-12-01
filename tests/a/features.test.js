import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia, defineStore } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { readFileSync } from 'node:fs'
import { highlightCode } from '../../src/domain/syntaxHighlighter.js'
import SyntaxCodeEditor from '../../src/components/common/SyntaxCodeEditor.vue'
import MetricCard from '../../src/components/common/MetricCard.vue'
import ImageCapture from '../../src/components/editor/ImageCapture.vue'
import KnowledgeMap from '../../src/components/dashboard/KnowledgeMap.vue'
import DirectoryManager from '../../src/components/dashboard/DirectoryManager.vue'
import BackupDialog from '../../src/components/backup/BackupDialog.vue'
import BaseDialog from '../../src/components/common/BaseDialog.vue'
import AppLayout from '../../src/layouts/AppLayout.vue'
import DashboardView from '../../src/views/DashboardView.vue'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { useNotebookStore } from '../../src/stores/notebook.js'
import { useUiStore } from '../../src/stores/ui.js'
import { exportDb, prepareImport } from '../../src/services/backup.js'
import { createImportPreview } from '../../src/services/importService.js'
import { calculateMetrics } from '../../src/domain/statistics.js'
import { buildQueue } from '../../src/domain/reviewRules.js'
import {
  composeExisting,
  readAndCompose,
  IMAGE_OPTIONS,
} from '../../src/media/imageComposer.js'
vi.mock('../../src/services/importService.js', () => ({
  createImportPreview: vi.fn(),
}))
vi.mock('../../src/domain/dates.js', () => ({ localDay: () => '2026-12-02' }))
vi.mock('../../src/domain/statistics.js', () => ({ calculateMetrics: vi.fn() }))
vi.mock('../../src/domain/reviewRules.js', () => ({ buildQueue: vi.fn() }))
const fixture = JSON.parse(
  readFileSync('team/07_冻结接口与联调/fixture.schema4.json', 'utf8'),
)
const failure = {
  ok: false,
  error: { code: 'STORAGE_FULL', message: '空间不足，请重试', retryable: true },
}
const preview = {
  previewId: 'preview-1',
  expectedRevision: 0,
  schemaVersion: 4,
  counts: {
    courses: 1,
    chapters: 2,
    tags: 3,
    questions: 3,
    reviewLogs: 1,
    exercises: 1,
    practiceLogs: 3,
  },
  warnings: [],
  excludedLegacyRecords: [],
}
let wrappers = []
beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function () {
      this.setAttribute('open', '')
    },
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: function () {
      this.removeAttribute('open')
    },
  })
  calculateMetrics.mockReturnValue({
    questionTotal: 3,
    dueToday: 1,
    overdue: 1,
    practiceUnderstoodRate: 2 / 3,
    dailyReview: [{ day: '2026-12-02', count: 0 }],
    weakTags: [],
  })
  buildQueue.mockReturnValue(['q-stack-01', 'q-binary-01'])
})
afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount())
  wrappers = []
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
function render(component, options = {}) {
  const wrapper = mount(component, options)
  wrappers.push(wrapper)
  return wrapper
}
describe('safe code highlighting and editing', () => {
  it('rejects oversized paste as a whole and commits IME text only on composition end', async () => {
    const wrapper = render(SyntaxCodeEditor, {
      props: { modelValue: 'ab', maxLength: 4, label: '代码' },
    })
    const input = wrapper.get('textarea')
    input.element.selectionStart = 2
    input.element.selectionEnd = 2
    await input.trigger('paste', { clipboardData: { getData: () => '12345' } })
    expect(wrapper.get('[role=alert]').text()).toContain('本次粘贴未插入')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await input.trigger('compositionstart')
    input.element.value = 'ab中'
    await input.trigger('input')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await input.trigger('compositionend')
    expect(wrapper.emitted('update:modelValue')[0]).toEqual(['ab中'])
  })
  it.each([
    ['javascript', 'const answer = Math.max(2, 3); // hello', 'keyword'],
    ['python', 'def answer():\n  print(True) # hi', 'keyword'],
    ['java', 'public int answer() { return 42; }', 'keyword'],
    ['cpp', 'int answer() { return nullptr; }', 'literal'],
  ])('highlights %s and preserves exact source', (language, source, kind) => {
    const container = document.createElement('div')
    container.innerHTML = highlightCode(source, language)
    expect(container.textContent).toBe(source)
    expect(container.querySelector('.syn-' + kind)).not.toBeNull()
  })
  it('escapes HTML, closing script tags, quotes and unknown languages', () => {
    const source = '</script><img src=x onerror=alert(1)>\n"&\'"'
    const container = document.createElement('div')
    container.innerHTML = highlightCode(source, 'javascript')
    expect(container.querySelectorAll('script,img')).toHaveLength(0)
    expect(container.textContent).toBe(source)
    expect(highlightCode(source, 'other')).not.toContain('<')
  })
  it('edits original code and preserves trailing newlines when switching languages', async () => {
    const wrapper = render(SyntaxCodeEditor, {
      props: {
        modelValue: 'let x = 1;\n',
        language: 'javascript',
        label: '错误代码',
      },
    })
    await wrapper.get('textarea').setValue('let x = 2;\n\n')
    expect(wrapper.get('textarea').attributes('aria-label')).toBe('错误代码')
    expect(wrapper.emitted('update:modelValue')[0][0]).toBe('let x = 2;\n\n')
    await wrapper.setProps({ language: 'python' })
    expect(wrapper.get('textarea').element.value).toBe('let x = 1;\n')
    expect(wrapper.get('pre').attributes('aria-hidden')).toBe('true')
  })
  it('inserts two spaces and synchronizes scrolling without changing parent data', async () => {
    const wrapper = render(SyntaxCodeEditor, {
      props: { modelValue: 'ab', label: '代码' },
    })
    const input = wrapper.get('textarea')
    input.element.selectionStart = 1
    input.element.selectionEnd = 1
    await input.trigger('keydown', { key: 'Tab' })
    expect(wrapper.emitted('update:modelValue')[0][0]).toBe('a  b')
    input.element.scrollTop = 38
    input.element.scrollLeft = 90
    await input.trigger('scroll')
    expect(wrapper.get('pre').element.scrollLeft).toBe(90)
    expect(wrapper.get('pre').element.scrollTop).toBe(38)
  })
  it('enforces readonly and insertion limit, emits blur', async () => {
    const wrapper = render(SyntaxCodeEditor, {
      props: {
        modelValue: 'abcd',
        maxLength: 4,
        readonly: true,
        label: '参考',
      },
    })
    expect(wrapper.get('textarea').attributes()).toHaveProperty('readonly')
    await wrapper.setProps({ readonly: false })
    await wrapper.get('textarea').trigger('keydown', { key: 'Tab' })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.get('[role=alert]').text()).toContain('4')
    await wrapper.get('textarea').trigger('blur')
    expect(wrapper.emitted('blur')).toHaveLength(1)
  })
})
describe('catalog and homepage contracts', () => {
  it('exposes metric activation as a keyboard-accessible button', async () => {
    const activate = vi.fn()
    const wrapper = render(MetricCard, {
      props: { label: '当前错题数', value: 3, onActivate: activate },
    })
    await wrapper.get('button').trigger('click')
    expect(activate).toHaveBeenCalledOnce()
    expect(wrapper.get('button').attributes('aria-label')).toBe('当前错题数：3')
  })
  it('renders zero-count labels and emits stable IDs, query and creation intents', async () => {
    const wrapper = render(KnowledgeMap, {
      props: {
        chapters: [
          {
            id: 'ch-long',
            name: '一个很长很长的章节名称',
            courseName: '数据结构',
          },
        ],
        tags: [{ id: 'tag-empty', name: '新标签' }],
        counts: { chapters: { 'ch-long': 0 }, tags: { 'tag-empty': 0 } },
      },
    })
    expect(wrapper.text()).toContain('0 题')
    await wrapper.get('.chapter-tile').trigger('click')
    expect(wrapper.emitted('selectChapter')[0]).toEqual(['ch-long'])
    await wrapper.get('.tag-cloud-item').trigger('click')
    expect(wrapper.emitted('selectTag')[0]).toEqual(['tag-empty'])
    await wrapper.get('input').setValue('查找')
    expect(wrapper.emitted('update:query')[0]).toEqual(['查找'])
    await wrapper.findAll('.directory-label button')[1].trigger('click')
    expect(wrapper.emitted('createTag')).toHaveLength(1)
  })
  it('renders three distinct empty search groups', () => {
    const wrapper = render(KnowledgeMap, {
      props: {
        query: 'missing',
        searchResults: { chapters: [], tags: [], questions: [] },
      },
    })
    expect(wrapper.text()).toContain('没有匹配章节')
    expect(wrapper.text()).toContain('没有匹配标签')
    expect(wrapper.text()).toContain('没有匹配的题目名称')
  })
  it('retains directory input and the same commandId after a failed retry', async () => {
    useWorkspaceStore().initialize()
    const notebook = useNotebookStore()
    const create = vi.spyOn(notebook, 'createTag').mockResolvedValue(failure)
    const wrapper = render(DirectoryManager, {
      props: { modelValue: false, initialKind: 'tag' },
    })
    await wrapper.setProps({ modelValue: true })
    await wrapper.get('input:not([type=color])').setValue('新的标签')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(create).toHaveBeenCalledTimes(2)
    expect(create.mock.calls[0][1]).toBe(create.mock.calls[1][1])
    expect(wrapper.get('input:not([type=color])').element.value).toBe(
      '新的标签',
    )
    expect(wrapper.get('[role=alert]').text()).toBe(failure.error.message)
  })
  it('uses shared metrics and queue functions and recomputes when db changes', async () => {
    // Writable test-only workspace. Production workspace remains owned by D.
    const pinia = createPinia()
    setActivePinia(pinia)
    const testWorkspace = defineStore('workspace', {
      state: () => ({
        db: structuredClone(fixture),
        ready: true,
        initializationError: null,
      }),
    })()
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'dashboard', component: DashboardView },
        {
          path: '/notebook',
          name: 'notebook',
          component: { template: '<p>notebook</p>' },
        },
        {
          path: '/notebook/new',
          name: 'question-create',
          component: { template: '<p>new</p>' },
        },
        {
          path: '/notebook/:questionId',
          name: 'question-detail',
          component: { template: '<p>detail</p>' },
        },
        {
          path: '/review',
          name: 'review',
          component: { template: '<p>review</p>' },
        },
        {
          path: '/practice',
          name: 'practice',
          component: { template: '<p>practice</p>' },
        },
      ],
    })
    await router.push('/')
    const wrapper = render(DashboardView, {
      global: { plugins: [pinia, router] },
    })
    expect(wrapper.text()).toContain('66.7%')
    expect(calculateMetrics).toHaveBeenCalledWith(
      testWorkspace.db,
      { courseId: null, range: '7d' },
      '2026-12-02',
    )
    expect(buildQueue).toHaveBeenCalledWith(
      testWorkspace.db,
      { mode: 'due' },
      '2026-12-02',
    )
    await wrapper
      .get('input[aria-label="搜索章节、标签或题目名称"]')
      .setValue('查找')
    await flushPromises()
    expect(router.currentRoute.value.query.q).toBe('查找')
    expect(wrapper.findAll('.search-question').length).toBe(2)
    const before = calculateMetrics.mock.calls.length
    testWorkspace.db = {
      ...testWorkspace.db,
      revision: testWorkspace.db.revision + 1,
    }
    await flushPromises()
    expect(calculateMetrics.mock.calls.length).toBeGreaterThan(before)
    calculateMetrics.mockImplementation(() => {
      throw Error('dependency unavailable')
    })
    testWorkspace.db = {
      ...testWorkspace.db,
      revision: testWorkspace.db.revision + 1,
    }
    await flushPromises()
    expect(wrapper.text()).toContain('统计暂不可用')
    expect(wrapper.text()).not.toContain('66.7%')
  })
})
describe('backup and recovery boundary', () => {
  it('exports schema4 entities with images and excludes unrelated top-level state', async () => {
    const result = exportDb({ ...fixture, token: 'secret', session: 'private' })
    expect(result.fileName).toMatch(
      /^codereview-backup-\d{4}-\d{2}-\d{2}\.json$/,
    )
    const content = await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.readAsText(result.blob)
    })
    expect(JSON.parse(content)).toEqual(fixture)
    expect(content).not.toContain('secret')
  })
  it('delegates import validation to D unchanged', async () => {
    createImportPreview.mockResolvedValue(failure)
    const file = new File(['bad'], 'bad.json')
    expect(await prepareImport(file, fixture)).toEqual(failure)
    expect(createImportPreview).toHaveBeenCalledWith(file, fixture)
  })
  it('emits only previewId on confirmed import and shows exclusions', async () => {
    const wrapper = render(BackupDialog, {
      props: {
        modelValue: true,
        preview: {
          ...preview,
          excludedLegacyRecords: [
            { kind: 'practice', id: 'old', reason: '旧选择题' },
          ],
        },
      },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('旧选择题')
    const confirm = wrapper
      .findAll('button')
      .find((button) => button.text() === '确认覆盖当前数据')
    await confirm.trigger('click')
    expect(wrapper.emitted('confirmReplace')[0]).toEqual(['preview-1'])
  })
  it('keeps backup dialog and preview open after a failed restore', async () => {
    const workspace = useWorkspaceStore()
    workspace.initialize()
    vi.spyOn(workspace, 'replaceFromImport').mockResolvedValue(failure)
    createImportPreview.mockResolvedValue({ ok: true, value: preview })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          name: 'dashboard',
          component: { template: '<h1>test</h1>' },
        },
        ...['notebook', 'review', 'practice', 'analytics'].map((name) => ({
          path: '/' + name,
          name,
          component: { template: '<p>test</p>' },
        })),
      ],
    })
    await router.push('/')
    const wrapper = render(AppLayout, { global: { plugins: [router] } })
    useUiStore().openDialog('backup')
    await flushPromises()
    const dialog = wrapper.findComponent(BackupDialog)
    dialog.vm.$emit('selectFile', new File(['{}'], 'backup.json'))
    await flushPromises()
    dialog.vm.$emit('confirmReplace', 'preview-1')
    await flushPromises()
    expect(useUiStore().dialog.name).toBe('backup')
    expect(dialog.props('preview')).toEqual(preview)
    expect(wrapper.get('[role=alert]').text()).toBe(failure.error.message)
  })
  it('invalidates the old preview when the next selected file is oversized', async () => {
    const workspace = useWorkspaceStore()
    workspace.initialize()
    const replace = vi
      .spyOn(workspace, 'replaceFromImport')
      .mockResolvedValue(failure)
    createImportPreview.mockResolvedValue({ ok: true, value: preview })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          name: 'dashboard',
          component: { template: '<h1>test</h1>' },
        },
        ...['notebook', 'review', 'practice', 'analytics'].map((name) => ({
          path: '/' + name,
          name,
          component: { template: '<p>test</p>' },
        })),
      ],
    })
    await router.push('/')
    const wrapper = render(AppLayout, { global: { plugins: [router] } })
    useUiStore().openDialog('backup')
    await flushPromises()
    const dialog = wrapper.findComponent(BackupDialog)
    const input = dialog.get('input[type=file]')
    async function choose(file) {
      Object.defineProperty(input.element, 'files', {
        configurable: true,
        value: [file],
      })
      await input.trigger('change')
      await flushPromises()
    }
    await choose(new File(['{}'], 'A.json'))
    expect(dialog.props('preview').previewId).toBe('preview-1')
    expect(dialog.text()).toContain('确认覆盖当前数据')
    const largeFile = new File(['x'], 'B.json')
    Object.defineProperty(largeFile, 'size', { value: 5 * 1024 * 1024 + 1 })
    await choose(largeFile)
    expect(dialog.props('preview')).toBeNull()
    expect(dialog.text()).not.toContain('确认覆盖当前数据')
    expect(wrapper.get('[role=alert]').text()).toContain('文件不能超过 5 MiB')
    expect(createImportPreview).toHaveBeenCalledTimes(1)
    dialog.vm.$emit('confirmReplace', 'preview-1')
    await flushPromises()
    expect(replace).not.toHaveBeenCalled()
    createImportPreview.mockResolvedValue({
      ok: true,
      value: { ...preview, previewId: 'preview-C' },
    })
    await choose(new File(['{}'], 'C.json'))
    expect(dialog.props('preview').previewId).toBe('preview-C')
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    dialog.vm.$emit('confirmReplace', 'preview-1')
    await flushPromises()
    expect(replace).not.toHaveBeenCalled()
    dialog.vm.$emit('confirmReplace', 'preview-C')
    await flushPromises()
    expect(replace).toHaveBeenCalledExactlyOnceWith('preview-C')
  })
  it('rejects a stale import preview before calling workspace replacement', async () => {
    const workspace = useWorkspaceStore()
    workspace.initialize()
    const replace = vi
      .spyOn(workspace, 'replaceFromImport')
      .mockResolvedValue(failure)
    createImportPreview.mockResolvedValue({
      ok: true,
      value: { ...preview, expectedRevision: workspace.revision + 1 },
    })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          name: 'dashboard',
          component: { template: '<h1>test</h1>' },
        },
        ...['notebook', 'review', 'practice', 'analytics'].map((name) => ({
          path: '/' + name,
          name,
          component: { template: '<p>test</p>' },
        })),
      ],
    })
    await router.push('/')
    const wrapper = render(AppLayout, { global: { plugins: [router] } })
    useUiStore().openDialog('backup')
    await flushPromises()
    const dialog = wrapper.findComponent(BackupDialog)
    dialog.vm.$emit('selectFile', new File(['{}'], 'backup.json'))
    await flushPromises()
    dialog.vm.$emit('confirmReplace', 'preview-1')
    await flushPromises()
    expect(replace).not.toHaveBeenCalled()
    expect(dialog.props('preview').previewId).toBe('preview-1')
    expect(wrapper.get('[role=alert]').text()).toContain('当前数据已变化')
    expect(useUiStore().dialog.name).toBe('backup')
  })
  it('returns keyboard focus to the trigger on dialog close', async () => {
    const trigger = document.createElement('button')
    document.body.append(trigger)
    trigger.focus()
    const wrapper = render(BaseDialog, {
      props: { modelValue: false, title: 'test' },
      attachTo: document.body,
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    expect(document.activeElement).toBe(trigger)
    trigger.remove()
  })
})
describe('image service contracts', () => {
  it('rejects invalid file type, original size and too many files', async () => {
    expect(
      (
        await readAndCompose(
          [new File(['x'], 'x.svg', { type: 'image/svg+xml' })],
          IMAGE_OPTIONS,
        )
      ).error.code,
    ).toBe('IMAGE_INVALID')
    expect(
      (
        await readAndCompose(
          [
            new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'big.png', {
              type: 'image/png',
            }),
          ],
          IMAGE_OPTIONS,
        )
      ).error.code,
    ).toBe('IMAGE_TOO_LARGE')
    expect(
      (await readAndCompose(Array(9).fill(new File([], 'x')), IMAGE_OPTIONS))
        .error.code,
    ).toBe('IMAGE_TOO_LARGE')
  })
  it('returns null for empty images and explicit cancellation', async () => {
    expect(await composeExisting([])).toEqual({ ok: true, value: null })
    const controller = new AbortController()
    controller.abort()
    expect(
      (await readAndCompose([], IMAGE_OPTIONS, controller.signal)).error.code,
    ).toBe('REQUEST_CANCELLED')
  })
  it('rejects malformed image URLs without mutating original input', async () => {
    const images = [
      {
        id: 'a',
        dataUrl: 'javascript:alert(1)',
        width: 1,
        height: 1,
        order: 0,
      },
    ]
    expect((await composeExisting(images)).error.code).toBe('IMAGE_INVALID')
    expect(images[0].dataUrl).toBe('javascript:alert(1)')
  })
  it('resizes decoded files to JPEG and revokes temporary URLs', async () => {
    const draws = [],
      revoked = []
    vi.stubGlobal(
      'Image',
      class {
        naturalWidth = 100
        naturalHeight = 60
        set src(value) {
          if (value) queueMicrotask(() => this.onload?.())
        }
      },
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => ({
        fillStyle: '',
        fillRect: vi.fn(),
        drawImage: (...args) => draws.push(args),
      }),
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/jpeg;base64,YQ==',
    )
    URL.createObjectURL = vi.fn(() => 'blob:test')
    URL.revokeObjectURL = vi.fn((url) => revoked.push(url))
    const file = new File(['image'], 'a.png', { type: 'image/png' })
    const result = await readAndCompose([file], IMAGE_OPTIONS)
    expect(result.ok).toBe(true)
    expect(result.value.images[0]).toMatchObject({
      width: 100,
      height: 60,
      order: 0,
    })
    expect(result.value.mergedImage.height).toBe(60)
    expect(revoked).toEqual(['blob:test'])
    expect(draws.length).toBeGreaterThan(1)
  })
  it('emits file, move and remove intents without changing props', async () => {
    const images = [
      {
        id: 'first',
        dataUrl: 'data:image/png;base64,YQ==',
        width: 1,
        height: 1,
        order: 0,
      },
      {
        id: 'second',
        dataUrl: 'data:image/png;base64,YQ==',
        width: 1,
        height: 1,
        order: 1,
      },
    ]
    const wrapper = render(ImageCapture, { props: { images } })
    await wrapper.get('[aria-label="下移第 1 张截图"]').trigger('click')
    expect(wrapper.emitted('move')[0]).toEqual([{ id: 'first', toIndex: 1 }])
    await wrapper.get('[aria-label="移除第 2 张截图"]').trigger('click')
    expect(wrapper.emitted('remove')[0]).toEqual(['second'])
    expect(images).toHaveLength(2)
    await wrapper.setProps({ busy: true })
    expect(
      wrapper.get('[aria-label="下移第 1 张截图"]').attributes(),
    ).toHaveProperty('disabled')
  })
})
