// Owner C. G0 no session advancement.
import { defineStore } from 'pinia'
/** @type {import('../domain/ports').PracticePort} */
export const usePracticeStore = defineStore('practice', {
  state: () => ({ attempt: null, currentExercise: null }),
  actions: {
    startAttempt(input) {
      void input
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '真实数据层尚未接入',
          retryable: false,
        },
      }
    },
    setCode(code) {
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
    revealReference() {
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '真实数据层尚未接入',
          retryable: false,
        },
      }
    },
    setRating(rating) {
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
    exitAttempt() {},
    findExercises(filter) {
      void filter
      throw new Error('G0: findExercises 尚未实现，由 C 接手')
    },
  },
})
