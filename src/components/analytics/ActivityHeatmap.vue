<script setup>
const props = defineProps({
  activity: { type: Array, default: () => [] },
})
const emit = defineEmits(['selectDay'])
function level(count) {
  if (count === 0) return 0
  if (count === 1) return 1
  if (count <= 3) return 2
  return 3
}
const days = () => props.activity.map((item) => item.day).join('，')
</script>
<template>
  <section class="heatmap-card">
    <div class="heading">
      <h2>学习活跃度</h2>
      <span class="muted">复习提交 + 训练提交</span>
    </div>
    <div class="cells" role="group" :aria-label="`每日提交次数：${days()}`">
      <button
        v-for="item in activity"
        :key="item.day"
        type="button"
        class="cell"
        :class="`level-${level(item.count)}`"
        :title="`${item.day}：${item.count} 次提交`"
        :aria-label="`${item.day}，${item.count} 次提交，查看明细`"
        @click="emit('selectDay', item.day)"
      />
    </div>
    <p class="legend">
      <span>少</span><i class="level-0" /><i class="level-1" /><i
        class="level-2"
      /><i class="level-3" /><span>多：0 / 1 / 2–3 / ≥4 次</span>
    </p>
  </section>
</template>
<style scoped>
.heatmap-card {
  min-width: 0;
  padding: 20px;
  background: var(--cr-surface);
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-card);
  box-shadow: var(--cr-shadow-card);
}
.heading {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 12px;
}
.cells {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 16px 0;
}
.cell {
  width: 16px;
  height: 16px;
  border: 1px solid var(--cr-border);
  border-radius: 4px;
  padding: 0;
}
.level-0 {
  background: var(--cr-border);
}
.level-1 {
  background: #d8d0f4;
}
.level-2 {
  background: #9f8ce1;
}
.level-3 {
  background: var(--cr-primary);
}
.legend {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--cr-muted);
  margin: 0;
}
.legend i {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  border: 1px solid var(--cr-border);
}
@media (max-width: 767px) {
  .heatmap-card {
    padding: 16px;
  }
}
</style>
