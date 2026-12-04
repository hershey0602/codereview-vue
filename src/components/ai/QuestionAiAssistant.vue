<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useWorkspaceStore } from '../../stores/workspace.js'
import { useAiStore } from '../../stores/ai.js'
import AiChatPanel from './AiChatPanel.vue'
import AiFloatingButton from './AiFloatingButton.vue'
const props = defineProps({
  questionId: { type: String, default: '' },
  enabled: { type: Boolean, default: true },
})
defineEmits([])
const workspace = useWorkspaceStore(),
  ai = useAiStore()
const open = ref(false),
  error = ref(null),
  requestId = ref(null)
const question = computed(() =>
  workspace.db.questions.find((q) => q.id === props.questionId),
)
const context = computed(() =>
  question.value
    ? {
        id: question.value.id,
        title: question.value.title,
        language: question.value.language,
        tagNames: question.value.tagIds
          .map((id) => workspace.db.tags.find((t) => t.id === id)?.name)
          .filter(Boolean),
      }
    : null,
)
function cancel() {
  if (requestId.value) ai.cancel(requestId.value)
}
function show() {
  if (question.value && props.enabled) open.value = true
}
async function send(input) {
  const id = props.questionId
  requestId.value = crypto.randomUUID()
  const token = requestId.value
  error.value = null
  const result = await ai.sendMessage({
    questionId: id,
    ...input,
    requestId: token,
  })
  if (props.questionId === id && requestId.value === token) {
    error.value = result.ok ? null : result.error
    requestId.value = null
  }
}
watch(
  () => props.questionId,
  () => {
    cancel()
    open.value = false
    error.value = null
    requestId.value = null
  },
)
watch(
  () => question.value?.id,
  (id) => {
    if (!id) {
      cancel()
      open.value = false
    }
  },
)
watch(open, (value) => {
  if (!value) cancel()
})
watch(
  () => workspace.importEpoch,
  () => {
    cancel()
    open.value = false
    error.value = null
  },
)
onMounted(() => ai.refreshCapabilities())
onBeforeUnmount(cancel)
defineExpose({ open: show })
</script>
<template>
  <template v-if="enabled && question">
    <AiFloatingButton
      :expanded="open"
      :available="ai.availability.chat"
      @toggle="show"
    />
    <AiChatPanel
      :key="questionId"
      v-model="open"
      :context="context"
      :messages="ai.sessionsByQuestionId[questionId] ?? []"
      :pending="!!requestId"
      :availability="ai.availability"
      :error="error"
      @send="send"
      @cancel="cancel"
      @clear="ai.clearConversation(questionId)"
    />
  </template>
</template>
