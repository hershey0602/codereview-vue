import { computed } from 'vue'
import { useWorkspaceStore } from '../stores/workspace.js'
import { useNotebookStore } from '../stores/notebook.js'
import { calculateMetrics } from '../domain/statistics.js'
import { buildQueue } from '../domain/reviewRules.js'
export function useDashboardData(today) {
  const workspace = useWorkspaceStore(),
    notebook = useNotebookStore()
  const metrics = computed(() => {
    try {
      if (!workspace.ready || !today.value || workspace.initializationError)
        return { value: null, error: '统计暂不可用，请稍后重试。' }
      return {
        value: calculateMetrics(
          workspace.db,
          { courseId: null, range: '7d' },
          today.value,
        ),
        error: null,
      }
    } catch {
      return { value: null, error: '统计暂不可用，请稍后重试。' }
    }
  })
  const queue = computed(() => {
    try {
      if (!workspace.ready || !today.value || workspace.initializationError)
        return { value: [], error: '复习队列暂不可用，请稍后重试。' }
      return {
        value: buildQueue(workspace.db, { mode: 'due' }, today.value)
          .map((id) => notebook.questionById(id))
          .filter(Boolean),
        error: null,
      }
    } catch {
      return { value: [], error: '复习队列暂不可用，请稍后重试。' }
    }
  })
  const chapters = computed(() =>
    workspace.db.chapters.map((chapter) => ({
      ...chapter,
      courseName:
        workspace.db.courses.find((course) => course.id === chapter.courseId)
          ?.name ?? '未归类',
    })),
  )
  const counts = computed(() => ({
    chapters: notebook.chapterCounts,
    tags: notebook.tagCounts,
  }))
  const recent = computed(() =>
    [...workspace.db.questions]
      .sort(
        (a, b) =>
          b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id),
      )
      .slice(0, 3),
  )
  return { workspace, notebook, metrics, queue, chapters, counts, recent }
}
