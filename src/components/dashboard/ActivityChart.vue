<script setup>
import { ref } from 'vue'
defineProps({ days: { type: Array, default: () => [] }, loading: Boolean })
const expanded = ref(false)
</script>
<template>
  <section class="activity-chart">
    <div class="chart-heading">
      <h2>近 7 天复习</h2>
      <span>已提交的复习次数</span>
    </div>
    <p v-if="loading" role="status">统计暂不可用</p>
    <template v-else
      ><div
        class="bars"
        role="img"
        :aria-label="days.map((day) => `${day.day} ${day.count} 次`).join('，')"
      >
        <div v-for="day in days" :key="day.day" class="bar-column">
          <span>{{ day.count || '' }}</span>
          <div
            class="bar"
            :style="{
              height: `${(day.count / Math.max(1, ...days.map((item) => item.count))) * 100}%`,
            }"
            :title="`${day.day}：${day.count} 次`"
          />
          <small>{{ day.day.slice(5).replace('-', '/') }}</small>
        </div>
      </div>
      <p v-if="days.every((day) => day.count === 0)" class="chart-empty">
        近 7 天暂无复习记录
      </p>
      <button
        type="button"
        class="text-button"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? '收起数值表' : '查看数值表' }}
      </button>
      <table v-if="expanded">
        <caption>
          每日已提交复习次数（纵轴从 0 起）
        </caption>
        <thead>
          <tr>
            <th>日期</th>
            <th>次数</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="day in days" :key="day.day">
            <th>{{ day.day }}</th>
            <td>{{ day.count }}</td>
          </tr>
        </tbody>
      </table></template
    >
  </section>
</template>
<style scoped>
.activity-chart {
  padding: 24px;
}
.chart-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.chart-heading span {
  font-size: 12px;
  color: var(--cr-muted);
}
.bars {
  height: 165px;
  display: flex;
  gap: 14px;
  padding: 25px 0 28px;
  border-bottom: 1px solid var(--cr-border);
  margin: 18px 0;
}
.bar-column {
  flex: 1;
  min-width: 0;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
}
.bar-column > span {
  font-size: 12px;
  color: var(--cr-muted);
}
.bar {
  width: 60%;
  max-width: 32px;
  background: #d8d0f4;
  border-radius: 5px 5px 0 0;
  min-height: 1px;
  flex-shrink: 0;
}
.bar-column:last-child .bar {
  background: #9f8ce1;
}
.bar-column small {
  position: absolute;
  bottom: -26px;
  font-size: 12px;
  color: var(--cr-muted);
  white-space: nowrap;
}
.chart-empty {
  font-size: 14px;
  color: var(--cr-muted);
}
.text-button {
  border: 0;
  background: none;
  color: var(--cr-primary);
  font-size: 14px;
  padding: 0;
}
table {
  width: 100%;
  font-size: 14px;
  border-collapse: collapse;
}
th,
td {
  padding: 6px;
  text-align: left;
  border-bottom: 1px solid var(--cr-border);
}
caption {
  font-size: 12px;
  color: var(--cr-muted);
  margin: 8px;
}
</style>
