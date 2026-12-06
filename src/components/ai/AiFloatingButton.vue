<script setup>
defineProps({ expanded: Boolean, available: Boolean })
defineEmits(['toggle'])
</script>
<template>
  <button
    v-show="!expanded"
    type="button"
    class="ai-floating"
    aria-label="AI 助手"
    @click="$emit('toggle')"
  >
    <span aria-hidden="true">✦</span> AI 助手
  </button>
</template>
<style scoped>
.ai-floating {
  position: fixed;
  right: 24px;
  bottom: 24px;
  min-height: 52px;
  padding: 0 18px;
  border: 0;
  border-radius: 18px;
  color: white;
  background: var(--cr-ai-gradient);
  box-shadow: var(--cr-shadow-ai);
  z-index: 20;
  font-size: 14px;
  transition: transform 200ms;
}
.ai-floating span {
  font-size: 22px;
  margin-right: 8px;
}
@media (hover: hover) {
  .ai-floating:hover {
    transform: translateY(-2px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ai-floating:hover {
    transform: none;
  }
}
</style>
