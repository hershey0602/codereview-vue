// Owner D. G0 read-only fixture bridge; no persistence or transactions implemented.
import { defineStore } from 'pinia'
import { readonly, ref, computed } from 'vue'
import fixture from '../data/demoDb.json'
/** @returns {import('../domain/ports').WorkspacePort} */
export const useWorkspaceStore = defineStore('workspace', () => {
  const db = readonly(JSON.parse(JSON.stringify(fixture)))
  const ready = ref(false),
    initializationError = ref(null),
    importEpoch = ref(0)
  const revision = computed(() => db.revision)
  function initialize(mode) {
    if (mode !== undefined)
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '真实数据层尚未接入',
          retryable: false,
        },
      }
    ready.value = true
    return { ok: true, value: db }
  }
  async function execute(type, payload, options) {
    void [type, payload, options]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  }
  async function replaceFromImport(previewId) {
    void previewId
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
    db,
    ready,
    initializationError,
    revision,
    importEpoch,
    initialize,
    execute,
    replaceFromImport,
  }
})
