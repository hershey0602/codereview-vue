<!-- Owner A; frozen Props/Emits scaffold. -->
<script setup>
defineProps({
  images: { type: Array, default: () => [] },
  mergedImage: { type: Object, default: null },
  busy: { type: Boolean, default: false },
  error: { type: Object, default: null },
})
defineEmits(['addFiles', 'move', 'remove'])
</script>
<template>
  <section class="placeholder">
    <p>G0 接口占位 · A 在 G1 实现</p>
    <slot />
  </section>
</template>
