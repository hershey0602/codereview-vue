import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../src/router/index.js'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { useNotebookStore } from '../../src/stores/notebook.js'

vi.mock('../../src/stores/workspace.js', async () => {
  const { ref } = await import('vue')
  const { defineStore } = await import('pinia')
  const { notebookCommands } =
    await import('../../src/domain/commands/notebook.js')
  const { default: fixture } =
    await import('../../team/07_冻结接口与联调/fixture.schema4.json')
  const clone = (value) => JSON.parse(JSON.stringify(value))
  return {
    useWorkspaceStore: defineStore('workspace', () => {
      const db = ref(clone(fixture))
      const revision = ref(fixture.revision)
      const importEpoch = ref(0)
      let sequence = 0
      async function execute(type, payload) {
        const draft = clone(db.value)
        const result = notebookCommands[type](draft, payload, {
          today: '2026-12-02',
          now: '2026-12-02T04:00:00.000Z',
          nextId: () => `b-ui-${++sequence}`,
        })
        if (!result.ok) return result
        db.value = draft
        return {
          ok: true,
          value: { ...result.value, revision: ++revision.value },
        }
      }
      return {
        db,
        revision,
        importEpoch,
        ready: true,
        initializationError: null,
        execute,
      }
    }),
  }
})

let wrapper
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function renderEditor(target) {
  const pinia = createPinia()
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(target)
  const workspace = useWorkspaceStore(pinia)
  vi.spyOn(workspace, 'execute')
  const store = useNotebookStore(pinia)
  wrapper = mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { router, workspace, store }
}

function button(text, parent = wrapper) {
  const result = parent
    .findAll('button')
    .find((item) => item.text().trim() === text)
  expect(result, text).toBeDefined()
  return result
}
function dialog(title) {
  return wrapper.find(`dialog[aria-label="${title}"]`)
}

describe('编辑页与 NotebookPort 的集成（注入测试数据层）', () => {
  it('双击只会产生一次事务；存储配额失败后同一命令 ID 重试，成功回到原列表', async () => {
    const { workspace, router, store } = await renderEditor({
      name: 'question-create',
      query: {
        chapterId: 'ch-search',
        returnTo: '/notebook?chapterId=ch-search&sort=review-asc',
      },
    })
    let rejectWrite
    workspace.execute.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          rejectWrite = resolve
        }),
    )
    await wrapper.get('#notebook-title').setValue('演练保存')
    await wrapper.get('#notebook-description').setValue('给定 n，输出 n。')
    await wrapper.get('form').trigger('submit')
    await wrapper.get('form').trigger('submit')
    expect(workspace.execute).toHaveBeenCalledTimes(1)
    rejectWrite({
      ok: false,
      error: { code: 'STORAGE_FULL', retryable: true, message: '存储空间不足' },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('存储空间不足')
    expect(wrapper.get('#notebook-description').element.value).toBe(
      '给定 n，输出 n。',
    )
    const [, firstPayload] = workspace.execute.mock.calls[0]
    expect(firstPayload.input).not.toHaveProperty('dirty')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    const [, secondPayload] = workspace.execute.mock.calls[1]
    expect(secondPayload).toEqual(firstPayload)
    expect(router.currentRoute.value.query).toEqual({
      chapterId: 'ch-search',
      sort: 'review-asc',
    })
    const created = workspace.db.questions.filter(
      (item) => item.title === '演练保存',
    )
    expect(created).toHaveLength(1)
    expect(created[0]).toMatchObject({
      mastery: 'weak',
      nextReviewDate: '2026-12-03',
      tagIds: [],
      note: '',
    })
    expect(store.chapterCounts['ch-search']).toBe(3)
  })

  it('新建章节、复用标签都会回填，保留题面；导入时草稿保留且写入暂停', async () => {
    const { workspace } = await renderEditor(
      '/notebook/new?chapterId=ch-search',
    )
    await wrapper.get('#notebook-raw').setValue('保留这段原始文本')
    await wrapper.get('#notebook-description').setValue('保留描述')
    await button('新建章节').trigger('click')
    const chapter = dialog('新建章节')
    await chapter.get('input').setValue('图遍历')
    await chapter.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('#notebook-chapter').element.value).toBe('b-ui-1')
    await button('新建标签').trigger('click')
    const tag = dialog('新建标签')
    await tag.get('input').setValue(' 二分查找 ')
    await tag.get('form').trigger('submit')
    await flushPromises()
    expect(
      workspace.db.tags.filter((item) => item.name === '二分查找'),
    ).toHaveLength(1)
    expect(
      wrapper
        .findAll('input[type=checkbox]')
        .find((item) => item.element.checked).element.parentElement.textContent,
    ).toContain('二分查找')
    expect(wrapper.get('#notebook-raw').element.value).toBe('保留这段原始文本')
    workspace.importEpoch++
    await flushPromises()
    expect(wrapper.text()).toContain('当前草稿仍在')
    expect(wrapper.get('#notebook-description').element.value).toBe('保留描述')
    await wrapper.get('form').trigger('submit')
    expect(workspace.execute).toHaveBeenCalledTimes(2)
  })

  it('换章编辑时维持已掌握和 null 日期，重新计算两章计数', async () => {
    const { router, store } = await renderEditor('/notebook/q-mastered-01/edit')
    await wrapper.get('#notebook-chapter').setValue('ch-stack')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('notebook')
    expect(store.questionById('q-mastered-01')).toMatchObject({
      chapterId: 'ch-stack',
      mastery: 'mastered',
      nextReviewDate: null,
    })
    expect(store.chapterCounts['ch-search']).toBe(1)
    expect(store.chapterCounts['ch-stack']).toBe(2)
  })
})
