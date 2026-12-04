import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
vi.mock('../../src/stores/workspace.js', async () => ({
  useWorkspaceStore: (await import('./support.js')).useTestWorkspace,
}))
vi.mock('../../src/domain/dates.js', () => ({ localDay: () => '2026-12-02' }))
vi.mock('../../src/services/exerciseRepository.js', () => ({
  loadLocal: async () => ({ ok: true, value: [] }),
}))
vi.mock('../../src/services/aiClient.js', () => ({
  getCapabilities: async () => ({
    ok: true,
    value: { chat: false, generate: false },
  }),
}))
import PracticeView from '../../src/views/PracticeView.vue'
import AiChatPanel from '../../src/components/ai/AiChatPanel.vue'
import { useTestWorkspace } from './support.js'
import { useAiStore } from '../../src/stores/ai.js'
import { usePracticeStore } from '../../src/stores/practice.js'

// Based on A's ac-diagnostics.test.js.txt; expanded with the requested edge cases.
let wrapper
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
afterEach(() => {
  wrapper?.unmount()
  document.body.replaceChildren()
  vi.restoreAllMocks()
})
async function page(path, setup) {
  const pinia = createPinia()
  const workspace = useTestWorkspace(pinia)
  setup?.(workspace)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/practice', name: 'practice', component: PracticeView },
      {
        path: '/notebook/:questionId',
        name: 'question-detail',
        component: { template: '<p>detail</p>' },
      },
      {
        path: '/analytics',
        name: 'analytics',
        component: { template: '<p>analysis</p>' },
      },
      {
        path: '/review',
        name: 'review',
        component: { template: '<p>review</p>' },
      },
    ],
  })
  await router.push(path)
  wrapper = mount(
    { template: '<RouterView />' },
    { attachTo: document.body, global: { plugins: [pinia, router] } },
  )
  await flushPromises()
  return { pinia, workspace }
}
const button = (name) =>
  wrapper.findAll('button').find((item) => item.text() === name)
const link = (name) => wrapper.findAll('a').find((item) => item.text() === name)
const courseSelect = () =>
  wrapper
    .findAll('select')
    .find((select) => select.find('option[value="course-other"]').exists())
function addCourses(workspace) {
  workspace.db.courses.push(
    { ...workspace.db.courses[0], id: 'course-other', name: '其他课程' },
    { ...workspace.db.courses[0], id: 'course-empty', name: '空课程' },
  )
  workspace.db.chapters.push({
    ...workspace.db.chapters[0],
    id: 'chapter-other',
    courseId: 'course-other',
    name: '其他章节',
  })
  workspace.db.exercises.push({
    ...workspace.db.exercises[0],
    id: 'ex-other',
    title: '另一课程测试题',
    chapterId: 'chapter-other',
  })
}
describe('C-01 course boundaries (injected catalog)', () => {
  it('limits all chapters to the selected course, including courses with no chapters', async () => {
    const { workspace } = await page('/practice?mode=chapter', addCourses)
    const original = workspace.db.exercises[0].title
    expect(wrapper.text()).toContain('另一课程测试题')
    await courseSelect().setValue(workspace.db.courses[0].id)
    expect(wrapper.text()).toContain(original)
    expect(wrapper.text()).not.toContain('另一课程测试题')
    await courseSelect().setValue('course-empty')
    expect(wrapper.findAll('article')).toHaveLength(0)
    expect(wrapper.text()).toContain('没有符合条件的题目')
  })
  it('combines a specific chapter and title search, then clears all filters', async () => {
    const { workspace } = await page('/practice?mode=chapter', addCourses)
    await courseSelect().setValue(workspace.db.courses[0].id)
    const chapter = wrapper
      .findAll('select')
      .find((s) => s.find('option[value="ch-search"]').exists())
    await chapter.setValue('ch-search')
    expect(wrapper.text()).not.toContain('另一课程测试题')
    await wrapper.get('input[type="search"]').setValue('不存在的题名')
    expect(wrapper.findAll('article')).toHaveLength(0)
    await button('清除筛选').trigger('click')
    expect(courseSelect().element.value).toBe('')
    expect(wrapper.get('input[type="search"]').element.value).toBe('')
    expect(wrapper.text()).toContain('另一课程测试题')
    expect(wrapper.text()).toContain(workspace.db.exercises[0].title)
  })
})
async function startGenerated(path, selectedSource) {
  const state = await page(path)
  const ai = useAiStore(state.pinia)
  ai.availability = { chat: false, generate: true }
  vi.spyOn(ai, 'generateExercises').mockResolvedValue({
    ok: true,
    value: [{ ...state.workspace.db.exercises[0], sourceType: 'ai' }],
  })
  await flushPromises()
  await wrapper.findAll('input[type="checkbox"]')[0].setValue(true)
  await wrapper.findAll('select')[0].setValue(selectedSource)
  await button('生成编程题').trigger('click')
  await button('确认生成').trigger('click')
  await flushPromises()
  await button('开始训练').trigger('click')
  await flushPromises()
  return { ...state, practice: usePracticeStore(state.pinia) }
}
describe('C-02 active attempt source', () => {
  it.each([
    ['/practice?mode=ai', 'q-mastered-01'],
    ['/practice?mode=ai&sourceQuestionId=q-binary-01', 'q-mastered-01'],
  ])('links to the form source for %s', async (path, selected) => {
    const { practice } = await startGenerated(path, selected)
    expect(practice.attempt.sourceQuestionId).toBe(selected)
    expect(link('返回原题').attributes('href')).toBe(`/notebook/${selected}`)
    expect(wrapper.text()).not.toContain('来源错题已删除')
    practice.setCode('return 1')
    practice.revealReference()
    practice.setRating('understood')
    expect((await practice.submitStatus()).ok).toBe(true)
    await flushPromises()
    expect(link('回到原题复习').attributes('href')).toContain(
      `questionId=${selected}`,
    )
  })
  it('honors an explicitly cleared source instead of restoring the URL source', async () => {
    const { practice } = await startGenerated(
      '/practice?mode=ai&sourceQuestionId=q-binary-01',
      '',
    )
    expect(practice.attempt.sourceQuestionId).toBe(null)
    expect(link('返回原题')).toBeUndefined()
    expect(wrapper.text()).not.toContain('来源错题已删除')
  })
  it('warns only when the actual attempt source is deleted and never links to the old URL source', async () => {
    const { workspace } = await startGenerated(
      '/practice?mode=ai&sourceQuestionId=q-binary-01',
      'q-mastered-01',
    )
    workspace.db.questions = workspace.db.questions.filter(
      (q) => q.id !== 'q-mastered-01',
    )
    await flushPromises()
    expect(wrapper.text()).toContain('来源错题已删除')
    expect(link('返回原题')).toBeUndefined()
    expect(workspace.db.questions.some((q) => q.id === 'q-binary-01')).toBe(
      true,
    )
  })
})
const history = () =>
  Array.from({ length: 20 }, (_, i) => ({
    id: `message-${i}`,
    role: i % 2 ? 'assistant' : 'user',
    content: 'history',
  }))
async function chatPanel() {
  const messages = history()
  wrapper = mount(AiChatPanel, {
    attachTo: document.body,
    props: {
      modelValue: true,
      context: { id: 'q', title: 'Q', tagNames: [] },
      availability: { chat: true, generate: false },
      messages,
    },
  })
  await flushPromises()
  await wrapper.get('textarea').setValue('new question')
  await wrapper.findAll('input[type="checkbox"]')[0].setValue(true)
  await button('向 AI 提问').trigger('click')
  expect(wrapper.emitted('send')).toHaveLength(1)
  return messages
}
const appendAnswer = (messages) => [
  ...messages.slice(2),
  { id: 'new-user', role: 'user', content: 'new question' },
  { id: 'new-answer', role: 'assistant', content: 'new answer' },
]
describe('C-03 capped chat history', () => {
  it('clears the matching sent draft and scrolls when a new answer keeps the history length at 20', async () => {
    const messages = await chatPanel()
    const list = wrapper.get('[role="log"]').element
    Object.defineProperty(list, 'scrollHeight', {
      configurable: true,
      value: 500,
    })
    await wrapper.setProps({ messages: appendAnswer(messages) })
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toBe('')
    expect(list.scrollTop).toBe(500)
  })
  it('retains the draft on failure, then clears it after a successful retry', async () => {
    const messages = await chatPanel()
    await wrapper.setProps({ error: { message: '限流' } })
    expect(wrapper.get('textarea').element.value).toBe('new question')
    await button('重试').trigger('click')
    await wrapper.setProps({ error: null, messages: appendAnswer(messages) })
    expect(wrapper.get('textarea').element.value).toBe('')
  })
  it('preserves a draft edited after sending when the earlier response arrives', async () => {
    const messages = await chatPanel()
    await wrapper.get('textarea').setValue('next question')
    await wrapper.setProps({ messages: appendAnswer(messages) })
    expect(wrapper.get('textarea').element.value).toBe('next question')
  })
})
