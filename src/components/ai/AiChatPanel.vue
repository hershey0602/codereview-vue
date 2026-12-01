<!-- Owner C; frozen Props/Emits scaffold. -->
<script setup>
defineProps({
  modelValue: { type: Boolean, default: false },
  context: { type: Object, default: null },
  messages: { type: Array, default: () => [] },
  pending: { type: Boolean, default: false },
  availability: { type: Object, default: null },
  error: { type: Object, default: null },
})
defineEmits(['update:modelValue', 'send', 'cancel', 'retry', 'clear'])
</script>
<template>
  <section v-if="modelValue" class="placeholder">
    <p>G0 接口占位 · C 在 G1 实现</p>
    <button type="button" @click="$emit('update:modelValue', false)">
      关闭
    </button>
  </section>
</template>
