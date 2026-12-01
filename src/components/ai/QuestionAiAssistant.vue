<!-- Owner C; frozen Props/Emits scaffold. -->
<script setup>
defineProps({
  questionId: { type: String, default: '' },
  enabled: { type: Boolean, default: true },
})
defineEmits([])
</script>
<template>
  <aside v-if="enabled" class="placeholder">
    AI 助手 · AI服务尚未连接 · C 在 G1 实现
  </aside>
</template>
