<script setup>
import { ref, watch } from 'vue'
import BaseButton from '../common/BaseButton.vue'
import BaseDialog from '../common/BaseDialog.vue'
import { useNotebookStore } from '../../stores/notebook.js'
import { createCommandIntent } from './notebookPresentation.js'
const props = defineProps({ question: { type: Object, default: null } })
const emit = defineEmits(['cancel', 'deleted'])
const store = useNotebookStore()
const pending = ref(false)
const error = ref('')
let intent = createCommandIntent()
watch(
  () => props.question?.id,
  () => {
    intent = createCommandIntent()
    error.value = ''
  },
)
async function remove() {
  if (pending.value || !props.question) return
  const id = props.question.id
  pending.value = true
  error.value = ''
  try {
    const result = await store.deleteQuestion(id, intent(id))
    if (props.question?.id !== id) return
    if (result.ok) emit('deleted', id)
    else error.value = result.error.message
  } catch {
    error.value = '删除未完成，请重试。'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <BaseDialog
    :model-value="!!question"
    :busy="pending"
    title="删除错题"
    @cancel="$emit('cancel')"
  >
    <p>
      确认删除“{{
        question?.title
      }}”？这道错题的复习日志也会删除，训练记录会保留并解除原题关联。
    </p>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="row">
      <BaseButton
        variant="secondary"
        :disabled="pending"
        @click="$emit('cancel')"
        >取消</BaseButton
      >
      <BaseButton variant="danger" :loading="pending" @click="remove"
        >确认删除</BaseButton
      >
    </div>
  </BaseDialog>
</template>
