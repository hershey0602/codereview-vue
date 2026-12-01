import { createRouter, createWebHashHistory } from 'vue-router'
import DashboardView from '../views/DashboardView.vue'
import NotebookView from '../views/NotebookView.vue'
import QuestionDetailView from '../views/QuestionDetailView.vue'
import QuestionEditorView from '../views/QuestionEditorView.vue'
import ReviewView from '../views/ReviewView.vue'
import PracticeView from '../views/PracticeView.vue'
import AnalyticsView from '../views/AnalyticsView.vue'
import NotFoundView from '../views/NotFoundView.vue'
export const routes = [
  {
    path: '/',
    name: 'dashboard',
    component: DashboardView,
    meta: { title: '学习总览' },
  },
  {
    path: '/notebook',
    name: 'notebook',
    component: NotebookView,
    meta: { title: '我的错题本' },
  },
  {
    path: '/notebook/new',
    name: 'question-create',
    component: QuestionEditorView,
    meta: { title: '新建错题' },
  },
  {
    path: '/notebook/:questionId/edit',
    name: 'question-edit',
    component: QuestionEditorView,
    meta: { title: '编辑错题' },
  },
  {
    path: '/notebook/:questionId',
    name: 'question-detail',
    component: QuestionDetailView,
    meta: { title: '题目详情' },
  },
  {
    path: '/review',
    name: 'review',
    component: ReviewView,
    meta: { title: '开始复习' },
  },
  {
    path: '/practice',
    name: 'practice',
    component: PracticeView,
    meta: { title: '强化训练' },
  },
  {
    path: '/analytics',
    name: 'analytics',
    component: AnalyticsView,
    meta: { title: '学习分析' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: NotFoundView,
    meta: { title: '页面不存在' },
  },
]
export const router = createRouter({ history: createWebHashHistory(), routes })
router.afterEach((to) => {
  document.title = `${to.meta.title} · CodeReview`
})
