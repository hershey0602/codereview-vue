<!-- Owner C; frozen Props/Emits scaffold. -->
<script setup>
defineProps({
  modelValue: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  pending: { type: Boolean, default: false },
})
defineEmits(['update:modelValue', 'submit'])
</script>
<template>
  <section class="placeholder">
    <p>G0 接口占位 · C 在 G1 实现</p>
    <slot />
  </section>
</template>
