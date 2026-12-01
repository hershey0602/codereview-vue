// Owner C. G0 unavailable, no fabricated replies.
import { defineStore } from 'pinia'
/** @type {import('../domain/ports').AiPort} */
export const useAiStore = defineStore('ai', {
  state: () => ({ availability: { chat: false, generate: false } }),
  actions: {
    async sendMessage(input) {
      void input
      return {
        ok: false,
        error: {
          code: 'AI_UNAVAILABLE',
          message: 'AI服务尚未连接',
          retryable: false,
        },
      }
    },
    async generateExercises(input, requestId) {
      void [input, requestId]
      return {
        ok: false,
        error: {
          code: 'AI_UNAVAILABLE',
          message: 'AI服务尚未连接',
          retryable: false,
        },
      }
    },
    cancel(requestId) {
      void requestId
    },
    clearConversation(questionId) {
      void questionId
    },
  },
})
