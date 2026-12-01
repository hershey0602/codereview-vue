<!-- Owner B; frozen Props/Emits scaffold. -->
<script setup>
defineProps({
  modelValue: { type: Object, default: null },
  catalog: { type: Object, default: null },
  errors: { type: String, default: '' },
  saving: { type: Boolean, default: false },
})
defineEmits([
  'update:modelValue',
  'submit',
  'cancel',
  'createChapter',
  'createTag',
])
</script>
<template>
  <section class="placeholder">
    <p>G0 接口占位 · B 在 G1 实现</p>
    <slot />
  </section>
</template>
