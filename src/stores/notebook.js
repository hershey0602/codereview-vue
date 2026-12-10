import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useWorkspaceStore } from './workspace.js'

function compareReviewDates(a, b) {
  if (a.nextReviewDate === null) return Number(b.nextReviewDate !== null)
  if (b.nextReviewDate === null) return -1
  return a.nextReviewDate.localeCompare(b.nextReviewDate)
}

function counts(items, questions, idsOf) {
  const result = Object.fromEntries(items.map(({ id }) => [id, 0]))
  for (const question of questions) {
    for (const id of idsOf(question))
      if (Object.hasOwn(result, id)) result[id]++
  }
  return Object.freeze(result)
}

/** @returns {import('../domain/ports').NotebookPort} */
export const useNotebookStore = defineStore('notebook', () => {
  const workspace = useWorkspaceStore()
  const courses = computed(
    () => new Map(workspace.db.courses.map((course) => [course.id, course])),
  )
  const chapters = computed(
    () =>
      new Map(workspace.db.chapters.map((chapter) => [chapter.id, chapter])),
  )
  const tags = computed(
    () => new Map(workspace.db.tags.map((tag) => [tag.id, tag.name])),
  )
  const chapterCounts = computed(() =>
    counts(workspace.db.chapters, workspace.db.questions, (question) => [
      question.chapterId,
    ]),
  )
  const tagCounts = computed(() =>
    counts(
      workspace.db.tags,
      workspace.db.questions,
      (question) => question.tagIds,
    ),
  )
  const questionById = (id) =>
    workspace.db.questions.find((question) => question.id === id) ?? null

  function filterQuestions({
    q,
    courseId,
    chapterId,
    tagIds,
    mastery,
    favorite,
    sort,
  }) {
    const keyword = q.trim().toLowerCase()
    const sortBy = {
      'updated-desc': (a, b) => b.updatedAt.localeCompare(a.updatedAt),
      'created-desc': (a, b) => b.createdAt.localeCompare(a.createdAt),
      'review-asc': compareReviewDates,
    }
    return workspace.db.questions
      .filter((question) => {
        const chapter = chapters.value.get(question.chapterId)
        if (
          (courseId && chapter?.courseId !== courseId) ||
          (chapterId && question.chapterId !== chapterId) ||
          (mastery && question.mastery !== mastery) ||
          (favorite && !question.favorite) ||
          (tagIds.length && !tagIds.some((id) => question.tagIds.includes(id)))
        )
          return false
        const course = courses.value.get(chapter?.courseId)
        return (
          !keyword ||
          [
            question.title,
            question.rawStatement,
            question.description,
            question.sampleInput,
            question.sampleOutput,
            question.note,
            chapter?.name,
            course?.name,
            ...question.tagIds.map((id) => tags.value.get(id)),
          ].some((value) => value?.toLowerCase().includes(keyword))
        )
      })
      .sort((a, b) => {
        return (
          (sortBy[sort] ?? sortBy['updated-desc'])(a, b) ||
          a.id.localeCompare(b.id)
        )
      })
  }

  function execute(type, payload, commandId) {
    return workspace.execute(
      type,
      { ...payload, commandId },
      { expectedRevision: workspace.revision },
    )
  }
  return {
    questionById,
    filterQuestions,
    chapterCounts,
    tagCounts,
    createQuestion: (input, commandId) =>
      execute('notebook.createQuestion', { input }, commandId),
    updateQuestion: (questionId, input, commandId) =>
      execute('notebook.updateQuestion', { questionId, input }, commandId),
    deleteQuestion: (questionId, commandId) =>
      execute('notebook.deleteQuestion', { questionId }, commandId),
    setFavorite: (questionId, value, commandId) =>
      execute('notebook.setFavorite', { questionId, value }, commandId),
    createCourse: ({ name, color } = {}, commandId) =>
      execute('directory.create', { kind: 'course', name, color }, commandId),
    createChapter: ({ name, courseId } = {}, commandId) =>
      execute(
        'directory.create',
        { kind: 'chapter', name, courseId },
        commandId,
      ),
    createTag: ({ name } = {}, commandId) =>
      execute('directory.create', { kind: 'tag', name }, commandId),
    renameDirectory: ({ kind, id, name } = {}, commandId) =>
      execute('directory.rename', { kind, id, name }, commandId),
    deleteDirectory: ({ kind, id } = {}, commandId) =>
      execute('directory.delete', { kind, id }, commandId),
  }
})
