<script setup>
import { computed } from 'vue'
const props = defineProps({
  title: { type: String, required: true },
  items: { type: Array, default: () => [] },
})
const emit = defineEmits(['select'])
const peak = computed(() =>
  Math.max(1, ...props.items.map((item) => item.count)),
)
</script>
<template>
  <section class="distribution-card">
    <h2>{{ title }}</h2>
    <p v-if="!items.length" class="muted">暂无可展示的当前存量。</p>
    <ul v-else class="rows">
      <li v-for="item in items" :key="item.key">
        <button type="button" class="label" @click="emit('select', item.key)">
          {{ item.label }}
        </button>
        <span class="track" aria-hidden="true">
          <i
            :style="{
              width: `${(item.count / peak) * 100}%`,
              background: item.color ?? 'var(--cr-primary)',
            }"
          />
        </span>
        <span class="count">{{ item.count }}</span>
      </li>
    </ul>
    <p v-if="title.includes('标签')" class="note">
      一题可有多个标签，各项相加不等于总题数。
    </p>
  </section>
</template>
<style scoped>
.distribution-card {
  min-width: 0;
  padding: 20px;
  background: var(--cr-surface);
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-card);
  box-shadow: var(--cr-shadow-card);
}
.rows {
  list-style: none;
  padding: 0;
  margin: 16px 0 0;
  display: grid;
  gap: 10px;
}
.rows li {
  display: grid;
  grid-template-columns: minmax(72px, 28%) minmax(0, 1fr) 42px;
  gap: 10px;
  align-items: center;
  font-size: 14px;
}
.label {
  border: 0;
  padding: 0;
  background: none;
  color: var(--cr-primary);
  text-align: left;
  overflow-wrap: anywhere;
}
.track {
  display: block;
  height: 10px;
  border-radius: 5px;
  background: var(--cr-border);
  overflow: hidden;
}
.track i {
  display: block;
  height: 100%;
  border-radius: 5px;
}
.count {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.note {
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--cr-muted);
}
@media (max-width: 767px) {
  .distribution-card {
    padding: 16px;
  }
}
</style>
