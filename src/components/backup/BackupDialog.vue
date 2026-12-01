<!-- Owner A; frozen Props/Emits scaffold. -->
<script setup>
defineProps({
  modelValue: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  preview: { type: Object, default: null },
  error: { type: Object, default: null },
})
defineEmits(['update:modelValue', 'export', 'selectFile', 'confirmReplace'])
</script>
<template>
  <section v-if="modelValue" class="placeholder">
    <p>G0 接口占位 · A 在 G1 实现</p>
    <button type="button" @click="$emit('update:modelValue', false)">
      关闭
    </button>
  </section>
</template>
