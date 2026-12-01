<script setup>
defineProps({
  variant: { type: String, default: 'primary' },
  loading: Boolean,
  disabled: Boolean,
  type: { type: String, default: 'button' },
})
defineEmits(['click'])
</script>
<template>
  <button
    :type="type"
    class="btn"
    :class="variant"
    :disabled="disabled || loading"
    :aria-busy="loading"
    @click="$emit('click', $event)"
  >
    <span v-if="loading">处理中…</span><slot v-else />
  </button>
</template>
