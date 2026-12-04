<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
const props = defineProps({
  modelValue: { type: String, required: true },
  error: { type: String, default: '' },
  feedback: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue', 'requestParse'])
const input = ref(null)
const hasText = computed(() => !!props.modelValue.trim())
let frame
onBeforeUnmount(() => cancelAnimationFrame(frame))
async function paste(event) {
  if (event.defaultPrevented) return
  const clipboard = event.clipboardData
  const text = clipboard?.getData('text/plain')
  if (
    !text ||
    Array.from(clipboard.items ?? []).some(
      (item) => item.kind === 'file' && item.type.startsWith('image/'),
    )
  )
    return
  event.preventDefault()
  const target = event.target
  const newText =
    target.value.slice(0, target.selectionStart) +
    text +
    target.value.slice(target.selectionEnd)
  const cursor = target.selectionStart + text.length
  emit('update:modelValue', newText)
  await nextTick()
  input.value?.setSelectionRange(cursor, cursor)
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => emit('requestParse'))
}
</script>

<template>
  <div>
    <label for="notebook-raw">原始题面</label>
    <textarea
      id="notebook-raw"
      ref="input"
      data-field="rawStatement"
      rows="5"
      :value="modelValue"
      placeholder="支持整段粘贴自动识别"
      :aria-invalid="!!error"
      :aria-describedby="error ? 'notebook-raw-error' : undefined"
      @input="$emit('update:modelValue', $event.target.value)"
      @paste="paste"
    />
    <p v-if="error" id="notebook-raw-error" class="error">{{ error }}</p>
    <div class="parse-controls">
      <button
        type="button"
        class="btn secondary"
        :disabled="!hasText"
        @click="$emit('requestParse')"
      >
        重新识别
      </button>
      <span v-if="!hasText" class="muted">输入原始题面后可识别。</span>
      <span v-if="feedback" role="status">{{ feedback }}</span>
    </div>
  </div>
</template>

<style scoped>
label {
  margin: 0 0 4px;
}
textarea {
  width: 100%;
  resize: vertical;
}
.parse-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  font-size: 14px;
}
.error {
  color: var(--cr-danger);
  margin: 4px 0;
}
</style>
