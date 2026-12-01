import fixture from '../../team/07_冻结接口与联调/fixture.schema4.json'
import { defineStore } from 'pinia'
import { ref, computed, toRaw } from 'vue'
import { reviewCommands } from '../../src/domain/commands/review.js'
import { practiceCommands } from '../../src/domain/commands/practice.js'

// Contract adapter for D's not-yet-delivered workspace. This is never production code.
export const useTestWorkspace = defineStore('workspace', () => {
  const db = ref(structuredClone(fixture)),
    ready = ref(true),
    importEpoch = ref(0)
  const initializationError = ref(null),
    revision = computed(() => db.value.revision)
  const failure = ref(null),
    calls = ref([])
  async function execute(type, payload, options) {
    calls.value.push(structuredClone(payload))
    if (failure.value) return { ok: false, error: failure.value }
    if (options.expectedRevision !== db.value.revision)
      return {
        ok: false,
        error: { code: 'STALE_REVISION', message: 'stale', retryable: true },
      }
    const draft = structuredClone(toRaw(db.value))
    const handler = { ...reviewCommands, ...practiceCommands }[type]
    const result = handler(draft, payload, {
      today: '2026-12-02',
      now: '2026-12-02T04:00:00.000Z',
      nextId: () => crypto.randomUUID(),
    })
    if (!result.ok) return result
    if (result.value.changedIds.length) {
      draft.revision++
      db.value = draft
    }
    return { ok: true, value: { ...result.value, revision: db.value.revision } }
  }
  return {
    db,
    ready,
    initializationError,
    importEpoch,
    revision,
    failure,
    calls,
    execute,
  }
})
export const cloneFixture = () => structuredClone(fixture)
export const context = (today = '2026-12-02') => ({
  today,
  now: '2026-12-02T04:00:00.000Z',
  nextId: () => crypto.randomUUID(),
})
export const reviewPayload = (extra = {}) => ({
  commandId: 'cmd-review',
  sessionId: 'session-new',
  questionId: 'q-binary-01',
  answerCode: 'return -1;',
  rating: 'uncertain',
  ...extra,
})
export const practicePayload = (extra = {}) => ({
  commandId: 'cmd-practice',
  attemptId: 'attempt-new',
  sessionId: 'practice-new',
  exerciseSnapshot: cloneFixture().exercises[0],
  sourceQuestionId: 'q-binary-01',
  submittedCode: 'return -1;',
  selfRating: 'needs_work',
  ...extra,
})
