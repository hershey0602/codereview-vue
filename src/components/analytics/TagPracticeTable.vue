<script setup>
defineProps({ items: { type: Array, default: () => [] } })
const emit = defineEmits(['open', 'practice'])
const percent = (rate) =>
  rate === null || rate === undefined ? '—' : `${(rate * 100).toFixed(1)}%`
</script>
<template>
  <section class="tag-table">
    <h2>建议强化标签</h2>
    <p class="note">按最近 5 次训练自评计算，样本不足 3 次不列入建议。</p>
    <p v-if="!items.length" class="muted">暂无满足样本要求的标签建议。</p>
    <table v-else>
      <caption>
        训练自评样本，不是程序判题结论
      </caption>
      <thead>
        <tr>
          <th scope="col">标签</th>
          <th scope="col">样本</th>
          <th scope="col">理解</th>
          <th scope="col">理解比例</th>
          <th scope="col">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in items" :key="item.tagId">
          <th scope="row">
            <button
              type="button"
              class="link"
              @click="emit('open', item.tagId)"
            >
              {{ item.tagName ?? item.tagId }}
            </button>
          </th>
          <td>{{ item.sampleCount }}</td>
          <td>{{ item.understoodCount }}</td>
          <td>{{ percent(item.rate) }}</td>
          <td>
            <button
              type="button"
              class="link"
              :aria-label="`按标签 ${item.tagName ?? item.tagId} 强化训练`"
              @click="emit('practice', item.tagId)"
            >
              强化训练
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
<style scoped>
.tag-table {
  min-width: 0;
  padding: 20px;
  background: var(--cr-surface);
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-card);
  box-shadow: var(--cr-shadow-card);
}
.note {
  margin: 8px 0 14px;
  font-size: 12px;
  color: var(--cr-muted);
}
.table-scroll {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
caption {
  caption-side: top;
  text-align: left;
  font-size: 12px;
  color: var(--cr-muted);
  padding-bottom: 8px;
}
th,
td {
  padding: 8px 6px;
  text-align: left;
  border-bottom: 1px solid var(--cr-border);
}
.link {
  border: 0;
  padding: 0;
  background: none;
  color: var(--cr-primary);
}
@media (max-width: 767px) {
  .tag-table {
    padding: 16px;
    overflow-x: auto;
  }
}
</style>
