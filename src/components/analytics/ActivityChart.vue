<script setup>
import { computed } from 'vue'
const props = defineProps({
  days: { type: Array, default: () => [] },
  reviewCounts: { type: Array, default: () => [] },
  practiceCounts: { type: Array, default: () => [] },
  loading: Boolean,
})
const emit = defineEmits(['selectDay'])
const peak = computed(() =>
  Math.max(1, ...props.reviewCounts, ...props.practiceCounts),
)
const hasActivity = computed(() =>
  props.days.some(
    (_, index) =>
      (props.reviewCounts[index] ?? 0) + (props.practiceCounts[index] ?? 0) > 0,
  ),
)
function label(index) {
  return `${props.days[index]}：复习 ${props.reviewCounts[index] ?? 0} 次，训练 ${props.practiceCounts[index] ?? 0} 次`
}
</script>
<template>
  <section class="activity-card">
    <div class="heading">
      <h2>复习与训练趋势</h2>
      <p class="legend"><i class="review" />复习 <i class="practice" />训练</p>
    </div>
    <p v-if="loading" role="status">统计加载中…</p>
    <template v-else>
      <p v-if="!hasActivity" class="muted">所选时间段暂无已提交记录。</p>
      <div class="chart" role="group" aria-label="每日复习与训练提交次数">
        <button
          v-for="(day, index) in days"
          :key="day"
          type="button"
          class="column"
          :aria-label="label(index)"
          @click="emit('selectDay', day)"
        >
          <span class="pair">
            <i
              class="bar review"
              :style="{
                height: `${((reviewCounts[index] ?? 0) / peak) * 100}%`,
              }"
            />
            <i
              class="bar practice"
              :style="{
                height: `${((practiceCounts[index] ?? 0) / peak) * 100}%`,
              }"
            />
          </span>
          <small>{{ day.slice(5) }}</small>
        </button>
      </div>
      <details>
        <summary>查看数值表</summary>
        <table>
          <caption>
            纵轴从 0 起；两条序列分别为已提交复习与训练次数
          </caption>
          <thead>
            <tr>
              <th scope="col">日期</th>
              <th scope="col">复习</th>
              <th scope="col">训练</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(day, index) in days" :key="day">
              <th scope="row">{{ day }}</th>
              <td>{{ reviewCounts[index] ?? 0 }}</td>
              <td>{{ practiceCounts[index] ?? 0 }}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </template>
  </section>
</template>
<style scoped>
.activity-card {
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
  align-items: center;
  flex-wrap: wrap;
}
.legend {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 12px;
  color: var(--cr-muted);
}
.legend i {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}
i.review {
  background: var(--cr-primary);
}
i.practice {
  background: var(--cr-success);
}
.chart {
  display: flex;
  gap: 4px;
  height: 170px;
  margin: 20px 0 8px;
  overflow-x: auto;
  border-bottom: 1px solid var(--cr-border);
  padding-bottom: 22px;
}
.column {
  flex: 1 0 18px;
  min-width: 18px;
  max-width: 48px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  border: 0;
  background: none;
  padding: 0;
  position: relative;
}
.pair {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 135px;
}
.bar {
  display: block;
  width: 7px;
  min-height: 1px;
  border-radius: 3px 3px 0 0;
}
.bar.practice {
  background: var(--cr-success);
}
.column small {
  position: absolute;
  bottom: -20px;
  font-size: 10px;
  white-space: nowrap;
  color: var(--cr-muted);
}
details {
  margin-top: 26px;
}
summary {
  color: var(--cr-primary);
  font-size: 14px;
  cursor: pointer;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  margin-top: 10px;
}
caption,
th,
td {
  text-align: left;
  padding: 5px;
  border-bottom: 1px solid var(--cr-border);
}
caption {
  color: var(--cr-muted);
  font-size: 12px;
  border: 0;
}
@media (max-width: 767px) {
  .activity-card {
    padding: 16px;
  }
  .chart {
    height: 145px;
  }
  .pair {
    height: 110px;
  }
}
</style>
