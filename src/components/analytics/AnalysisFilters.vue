<script setup>
const props = defineProps({
  modelValue: { type: Object, required: true },
  courses: { type: Array, default: () => [] },
})
const emit = defineEmits(['update:modelValue'])
function patch(change) {
  emit('update:modelValue', { ...props.modelValue, ...change })
}
</script>
<template>
  <div class="analysis-filters" role="group" aria-label="分析筛选">
    <label>
      课程
      <select
        aria-label="筛选课程"
        :value="modelValue.courseId ?? ''"
        @change="patch({ courseId: $event.target.value || null })"
      >
        <option value="">全部课程</option>
        <option v-for="course in courses" :key="course.id" :value="course.id">
          {{ course.name }}
        </option>
      </select>
    </label>
    <label>
      时间
      <select
        aria-label="筛选时间范围"
        :value="modelValue.range"
        @change="patch({ range: $event.target.value })"
      >
        <option value="7d">近 7 天</option>
        <option value="30d">近 30 天</option>
        <option value="all">全部时间</option>
      </select>
    </label>
    <button
      type="button"
      class="clear"
      @click="emit('update:modelValue', { courseId: null, range: '30d' })"
    >
      清除筛选
    </button>
    <p class="hint">当前错题存量不受时间筛选影响；历史记录按当时快照统计。</p>
  </div>
</template>
<style scoped>
.analysis-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 18px;
  align-items: flex-end;
  margin: 18px 0 24px;
}
label {
  display: grid;
  gap: 6px;
  font-size: 13px;
  color: var(--cr-muted);
}
select {
  min-height: 40px;
  padding: 8px 12px;
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-control);
  background: var(--cr-surface);
  color: var(--cr-text);
}
.clear {
  min-height: 40px;
  padding: 8px 16px;
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-control);
  background: var(--cr-surface);
  color: var(--cr-primary);
}
.hint {
  flex-basis: 100%;
  margin: 0;
  font-size: 12px;
  color: var(--cr-muted);
}
@media (max-width: 767px) {
  label,
  select,
  .clear {
    width: 100%;
  }
}
</style>
