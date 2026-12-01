<script setup>
import { getCurrentInstance } from 'vue'
import AppIcon from './AppIcon.vue'
const instance = getCurrentInstance()
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '—' },
  hint: { type: String, default: '' },
  icon: { type: String, default: 'chart' },
})
defineEmits(['activate'])
</script>
<template>
  <article class="metric-card">
    <div>
      <span>{{ label }}</span><span class="metric-icon"
        ><AppIcon :name="icon"
      /></span>
    </div>
    <button
      v-if="instance.vnode.props?.onActivate"
      type="button"
      class="metric-value"
      :aria-label="`${label}：${value}`"
      @click="$emit('activate')"
    >
      {{ value }}
    </button>
    <p v-else class="metric-value">{{ value }}</p>
    <small>{{ hint }}</small>
  </article>
</template>
<style scoped>
.metric-card {
  min-width: 0;
  padding: 22px;
  background: var(--cr-surface);
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-card);
  box-shadow: var(--cr-shadow-card);
}
.metric-card > div {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  color: var(--cr-muted);
  font-size: 14px;
}
.metric-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
}
.metric-value {
  display: block;
  margin: 12px 0 8px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--cr-text);
  font-size: 33px;
  line-height: 1.25;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.metric-card small {
  font-size: 12px;
  color: var(--cr-muted);
}
.metric-card:nth-child(2) .metric-icon {
  background: #eaf5f2;
  color: var(--cr-success);
}
.metric-card:nth-child(3) .metric-icon {
  background: #fff3e6;
  color: var(--cr-warning);
}
@media (max-width: 767px) {
  .metric-card {
    padding: 17px;
  }
  .metric-value {
    font-size: 29px;
  }
}
</style>
