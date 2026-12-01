<script setup>
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'
const props = defineProps({
  modelValue: Boolean,
  title: { type: String, default: '' },
  busy: Boolean,
  closeOnBackdrop: { type: Boolean, default: true },
})
const emit = defineEmits(['update:modelValue', 'cancel'])
const dialog = ref(null)
let trigger
function close() {
  if (!props.busy) {
    emit('update:modelValue', false)
    emit('cancel')
  }
}
watch(
  () => props.modelValue,
  async (open) => {
    await nextTick()
    if (open) {
      trigger = document.activeElement
      if (!dialog.value?.open) dialog.value?.showModal?.()
    } else {
      dialog.value?.close?.()
      trigger?.focus()
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  dialog.value?.close?.()
  trigger?.focus()
})
</script>
<template>
  <dialog
    ref="dialog"
    class="dialog"
    :aria-label="title"
    @cancel.prevent="close"
    @click="
      (event) => {
        const bounds = dialog.getBoundingClientRect()
        if (
          event.target === dialog &&
          closeOnBackdrop &&
          (event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom)
        )
          close()
      }
    "
  >
    <header>
      <h2>{{ title }}</h2>
      <button type="button" :disabled="busy" @click="close">关闭</button>
    </header>
    <slot />
  </dialog>
</template>
