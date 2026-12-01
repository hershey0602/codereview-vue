// Owner C. G0 no session advancement.
import { defineStore } from 'pinia'
/** @type {import('../domain/ports').ReviewPort} */
export const useReviewStore = defineStore('review', {
  state: () => ({
    session: null,
    currentQuestion: null,
    progress: { completed: 0, total: 0, index: 0 },
    dueToday: [],
    overdue: [],
    dueQueue: [],
  }),
  actions: {
    startSession(start) {
      void start
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '真实数据层尚未接入',
          retryable: false,
        },
      }
    },
    setAnswerCode(code) {
      void code
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '真实数据层尚未接入',
          retryable: false,
        },
      }
    },
    reveal() {
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '真实数据层尚未接入',
          retryable: false,
        },
      }
    },
    selectRating(rating) {
      void rating
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '真实数据层尚未接入',
          retryable: false,
        },
      }
    },
    async submitStatus() {
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '真实数据层尚未接入',
          retryable: false,
        },
      }
    },
    exitSession() {},
  },
})
