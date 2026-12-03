import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import AnalyticsView from '../../src/views/AnalyticsView.vue'
import { useWorkspaceStore } from '../../src/stores/workspace.js'
import { fixtureDb } from './fixture.js'
import { STORAGE_KEY } from '../../src/domain/constants.js'

const Blank = { template: '<div />' }

async function render(withFixture, query = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  if (withFixture)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fixtureDb()))
  const workspace = useWorkspaceStore(pinia)
  workspace.initialize()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/analytics', name: 'analytics', component: AnalyticsView },
      { path: '/notebook', name: 'notebook', component: Blank },
      { path: '/notebook/new', name: 'question-create', component: Blank },
      {
        path: '/notebook/:questionId',
        name: 'question-detail',
        component: Blank,
      },
      { path: '/review', name: 'review', component: Blank },
      { path: '/practice', name: 'practice', component: Blank },
    ],
  })
  router.push({ path: '/analytics', query })
  await router.isReady()
  const wrapper = mount(AnalyticsView, {
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { wrapper, workspace, router }
}

describe('AnalyticsView', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-02T12:00:00.000Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })

  it('shows real fixture metrics, charts and traceable day detail', async () => {
    const { wrapper } = await render(true)
    const text = wrapper.text()
    expect(text).toContain('当前错题')
    expect(text).toContain('66.7%')
    expect(text).toContain('复习与训练趋势')
    expect(text).toContain('标签题目分布')
    expect(text).not.toContain('考点客观正确率')
    const dayButton = wrapper.find('button[aria-label*="2026-12-02"]')
    expect(dayButton.exists()).toBe(true)
    await dayButton.trigger('click')
    await flushPromises()
    const detail = wrapper.text()
    expect(detail).toContain('当日复习提交')
    expect(detail).toContain('当日训练提交')
    expect(detail).toContain('当前到期计划')
    wrapper.unmount()
  })

  it('separates an empty database from a filter with no match', async () => {
    const { wrapper } = await render(false)
    expect(wrapper.text()).toContain('从第一道错题开始')
    wrapper.unmount()
  })

  it('shows a no-match state with a clear-filter action when a course has logs but no questions', async () => {
    const db = fixtureDb()
    db.courses.push({
      id: 'course-empty',
      name: '无题课程',
      color: '#123456',
      createdAt: '2026-11-30T04:00:00.000Z',
    })
    for (const log of db.practiceLogs) log.courseIdSnapshot = 'course-empty'
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
    const { wrapper, router } = await render(false, {
      courseId: 'course-empty',
      range: '30d',
    })
    expect(wrapper.text()).toContain('没有符合条件的记录')
    expect(wrapper.text()).not.toContain('从第一道错题开始')
    const clear = wrapper
      .findAll('button')
      .find((button) => button.text() === '清除课程筛选')
    expect(clear).toBeTruthy()
    await clear.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.courseId).toBeUndefined()
    expect(wrapper.text()).toContain('66.7%')
    expect(wrapper.text()).not.toContain('没有符合条件的记录')
    wrapper.unmount()
  })

  it('shows a loading state before initialization completes', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/analytics', name: 'analytics', component: AnalyticsView },
      ],
    })
    router.push('/analytics')
    await router.isReady()
    const wrapper = mount(AnalyticsView, {
      global: { plugins: [pinia, router] },
    })
    expect(wrapper.text()).toContain('正在载入学习记录')
    wrapper.unmount()
  })

  it('updates the route query when filters change', async () => {
    const { wrapper, router } = await render(true)
    const select = wrapper.find('select[aria-label="筛选课程"]')
    await select.setValue('course-ds')
    await flushPromises()
    expect(router.currentRoute.value.query.courseId).toBe('course-ds')
    wrapper.unmount()
  })
})
