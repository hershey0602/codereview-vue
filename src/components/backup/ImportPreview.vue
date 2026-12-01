<script setup>
defineProps({ preview: { type: Object, required: true } })
const labels = {
  courses: '课程',
  chapters: '章节',
  tags: '标签',
  questions: '错题',
  reviewLogs: '复习记录',
  exercises: '训练题',
  practiceLogs: '训练记录',
}
</script>
<template>
  <section class="import-preview">
    <h3>恢复预览 · 数据版本 {{ preview.schemaVersion }}</h3>
    <dl>
      <div v-for="(label, key) in labels" :key="key">
        <dt>{{ label }}</dt>
        <dd>{{ preview.counts[key] }}</dd>
      </div>
    </dl>
    <p>确认后将整库替换。建议先导出当前记录。</p>
    <ul v-if="preview.warnings.length">
      <li v-for="warning in preview.warnings" :key="warning">{{ warning }}</li>
    </ul>
    <details v-if="preview.excludedLegacyRecords.length">
      <summary>
        查看不能转换的旧记录（{{ preview.excludedLegacyRecords.length }}）
      </summary>
      <ul>
        <li
          v-for="record in preview.excludedLegacyRecords"
          :key="`${record.kind}:${record.id}`"
        >
          {{ record.kind }} / {{ record.id }}：{{ record.reason }}
        </li>
      </ul>
    </details>
  </section>
</template>
<style scoped>
.import-preview {
  padding: 18px;
  background: var(--cr-primary-soft);
  border-radius: 9px;
  margin: 18px 0;
}
.import-preview dl {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.import-preview dl > div {
  display: flex;
  justify-content: space-between;
}
.import-preview dd {
  margin: 0;
  font-weight: 600;
}
.import-preview p,
.import-preview li {
  font-size: 14px;
}
</style>
