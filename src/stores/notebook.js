// Owner B. G0 display access only; filtering/counts are intentionally unimplemented.
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useWorkspaceStore } from './workspace.js'
/** @returns {import('../domain/ports').NotebookPort} */
export const useNotebookStore = defineStore('notebook', () => {
  const workspace = useWorkspaceStore()
  const chapterCounts = computed(() => ({})),
    tagCounts = computed(() => ({}))
  function questionById(id) {
    return workspace.db.questions.find((q) => q.id === id) ?? null
  }
  function filterQuestions(filter) {
    void filter
    throw new Error('G0: filterQuestions 尚未实现，由 B 接手')
  }
  async function createQuestion(input, commandId) {
    void [input, commandId]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  async function updateQuestion(id, input, commandId) {
    void [id, input, commandId]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  async function deleteQuestion(id, commandId) {
    void [id, commandId]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  async function setFavorite(id, value, commandId) {
    void [id, value, commandId]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  async function createCourse(input, commandId) {
    void [input, commandId]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  async function createChapter(input, commandId) {
    void [input, commandId]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  async function createTag(input, commandId) {
    void [input, commandId]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  async function renameDirectory(input, commandId) {
    void [input, commandId]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  async function deleteDirectory(input, commandId) {
    void [input, commandId]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  return {
    questionById,
    filterQuestions,
    chapterCounts,
    tagCounts,
    createQuestion,
    updateQuestion,
    deleteQuestion,
    setFavorite,
    createCourse,
    createChapter,
    createTag,
    renameDirectory,
    deleteDirectory,
  }
})
