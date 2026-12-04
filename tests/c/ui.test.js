import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
vi.mock('../../src/stores/workspace.js', async () => ({
  useWorkspaceStore: (await import('./support.js')).useTestWorkspace,
}))
vi.mock('../../src/domain/dates.js', () => ({
  localDay: () => '2026-12-02',
  addCalendarDays: (day, days) => {
    const [y, m, d] = day.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
  },
}))
vi.mock('../../src/services/exerciseRepository.js', () => ({
  loadLocal: async () => ({ ok: true, value: [] }),
}))
vi.mock('../../src/services/aiClient.js', () => ({
  getCapabilities: async () => ({
    ok: true,
    value: { chat: false, generate: false },
  }),
}))
import ReviewView from '../../src/views/ReviewView.vue'
import PracticeView from '../../src/views/PracticeView.vue'
import AiChatPanel from '../../src/components/ai/AiChatPanel.vue'
import SyntaxCodeEditor from '../../src/components/common/SyntaxCodeEditor.vue'
import { useTestWorkspace } from './support.js'
import { useReviewStore } from '../../src/stores/review.js'
import { useAiStore } from '../../src/stores/ai.js'
import { usePracticeStore } from '../../src/stores/practice.js'

const mounted = []
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  document.body.innerHTML = ''
})
async function page(_component, path) {
  const pinia = createPinia()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { name: 'review', path: '/review', component: ReviewView },
      { name: 'practice', path: '/practice', component: PracticeView },
      ...['dashboard', 'question-create', 'question-detail', 'analytics'].map(
        (name) => ({
          name,
          path: `/${name}${name === 'question-detail' ? '/:questionId' : ''}`,
          component: { template: '<div />' },
        }),
      ),
    ],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(
    { template: '<RouterView />' },
    {
      attachTo: document.body,
      global: { plugins: [pinia, router] },
    },
  )
  mounted.push(wrapper)
  await flushPromises()
  return { wrapper, router, pinia }
}
const button = (wrapper, name) =>
  wrapper.findAll('button').find((b) => b.text() === name)
const editor = (wrapper, label) =>
  wrapper
    .findAllComponents(SyntaxCodeEditor)
    .find((component) => component.props('label') === label)
describe('C pages with injected D ports (jsdom, not device QA)', () => {
  it('uses the source selected in the AI generation form for the resulting attempt', async () => {
    const { wrapper, pinia } = await page(PracticeView, '/practice?mode=ai')
    const ai = useAiStore(pinia)
    ai.availability = { chat: false, generate: true }
    vi.spyOn(ai, 'generateExercises').mockResolvedValue({
      ok: true,
      value: [{ ...useTestWorkspace(pinia).db.exercises[0], sourceType: 'ai' }],
    })
    await flushPromises()
    await wrapper.findAll('input[type="checkbox"]')[0].setValue(true)
    await wrapper.findAll('select')[0].setValue('q-mastered-01')
    await button(wrapper, '生成编程题').trigger('click')
    await button(wrapper, '确认生成').trigger('click')
    await flushPromises()
    await button(wrapper, '开始训练').trigger('click')
    expect(usePracticeStore(pinia).attempt.sourceQuestionId).toBe(
      'q-mastered-01',
    )
  })
  it('keeps notes/reference hidden until nonblank code, submits then advances', async () => {
    const { wrapper } = await page(
      ReviewView,
      '/review?mode=single&questionId=q-binary-01',
    )
    expect(editor(wrapper, '参考实现')).toBeUndefined()
    expect(wrapper.text()).not.toContain('区间没有缩小')
    await button(wrapper, '查看参考实现').trigger('click')
    expect(wrapper.get('[role="alert"]').text()).toContain('请先编写代码')
    await editor(wrapper, '重新作答').get('textarea').setValue('return 1;')
    await button(wrapper, '查看参考实现').trigger('click')
    expect(editor(wrapper, '参考实现').get('textarea').element.value).toBe(
      'left = mid + 1;',
    )
    await button(wrapper, '已掌握').trigger('click')
    await button(wrapper, '提交状态').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('本轮复习结束')
    expect(wrapper.text()).toContain('已完成 1 道题')
    expect(wrapper.text()).not.toContain('null')
  })
  it('blocks dirty navigation until confirmed; cancellation retains the draft', async () => {
    const { wrapper, router } = await page(
      ReviewView,
      '/review?mode=single&questionId=q-binary-01',
    )
    await editor(wrapper, '重新作答').get('textarea').setValue('unsaved')
    const pending = router.push('/dashboard')
    await flushPromises()
    expect(wrapper.text()).toContain('结束当前复习？')
    await button(wrapper, '继续作答').trigger('click')
    await pending
    expect(router.currentRoute.value.name).toBe('review')
    expect(editor(wrapper, '重新作答').get('textarea').element.value).toBe(
      'unsaved',
    )
  })
  it('renders retryable storage failure without losing the answer or counting success', async () => {
    const { wrapper, pinia } = await page(
      ReviewView,
      '/review?mode=single&questionId=q-binary-01',
    )
    const workspace = useTestWorkspace(pinia)
    workspace.failure = {
      code: 'STORAGE_FULL',
      message: '存储空间不足',
      retryable: true,
    }
    await editor(wrapper, '重新作答').get('textarea').setValue('return 1;')
    await button(wrapper, '查看参考实现').trigger('click')
    await button(wrapper, '不熟练 · 3天').trigger('click')
    await button(wrapper, '提交状态').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('存储空间不足')
    expect(editor(wrapper, '重新作答').get('textarea').element.value).toBe(
      'return 1;',
    )
    expect(useReviewStore(pinia).progress.completed).toBe(0)
  })
  it('trains a programming question and preserves its mastered source', async () => {
    const { wrapper, pinia } = await page(
      PracticeView,
      '/practice?mode=tag&tagId=tag-binary&sourceQuestionId=q-mastered-01',
    )
    await button(wrapper, '开始训练').trigger('click')
    expect(editor(wrapper, '参考实现')).toBeUndefined()
    await editor(wrapper, '训练代码').get('textarea').setValue('return 1;')
    await button(wrapper, '查看参考实现').trigger('click')
    await button(wrapper, '理解').trigger('click')
    await button(wrapper, '提交状态').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('训练状态已保存')
    expect(useTestWorkspace(pinia).db.questions[2].nextReviewDate).toBe(null)
  })
})
describe('AI panel keyboard and truthful unconfigured state', () => {
  it('does not send while unconfigured and retains the user draft', async () => {
    const wrapper = mount(AiChatPanel, {
      attachTo: document.body,
      props: {
        modelValue: true,
        context: {
          id: 'q',
          title: '题目',
          language: 'javascript',
          tagNames: [],
        },
        availability: { chat: false, generate: false },
      },
    })
    mounted.push(wrapper)
    await flushPromises()
    await wrapper.get('textarea').setValue('我的问题')
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toBeUndefined()
    expect(wrapper.text()).toContain('AI服务尚未连接')
    expect(wrapper.get('textarea').element.value).toBe('我的问题')
  })
  it('respects IME/Shift+Enter, consent and code default, clears only after successful assistant response', async () => {
    const wrapper = mount(AiChatPanel, {
      attachTo: document.body,
      props: {
        modelValue: true,
        context: { id: 'q', title: '题目', tagNames: [] },
        availability: { chat: true },
        messages: [],
      },
    })
    mounted.push(wrapper)
    await flushPromises()
    await wrapper.get('textarea').setValue('提示')
    await wrapper.findAll('input[type="checkbox"]')[0].setValue(true)
    await wrapper
      .get('textarea')
      .trigger('keydown', { key: 'Enter', isComposing: true })
    await wrapper
      .get('textarea')
      .trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(wrapper.emitted('send')).toBeUndefined()
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')[0][0]).toEqual({
      text: '提示',
      includeCode: false,
    })
    await wrapper.setProps({ error: { message: '限流' } })
    expect(wrapper.get('textarea').element.value).toBe('提示')
    await wrapper.setProps({
      messages: [{ id: 'answer', role: 'assistant', content: '来自测试服务' }],
    })
    expect(wrapper.get('textarea').element.value).toBe('')
  })
})
