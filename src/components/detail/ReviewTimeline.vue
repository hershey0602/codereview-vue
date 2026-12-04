<script setup>
import { computed } from 'vue'
const props = defineProps({ logs: { type: Array, required: true } })
const ordered = computed(() =>
  props.logs.toSorted(
    (a, b) =>
      b.reviewedAt.localeCompare(a.reviewedAt) || a.id.localeCompare(b.id),
  ),
)
const ratingLabels = {
  forgot: '没掌握',
  uncertain: '不熟练',
  mastered: '已掌握',
}
const formatter = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
</script>

<template>
  <section class="card">
    <h2>复习历史</h2>
    <p v-if="!ordered.length" class="muted">还没有复习记录。</p>
    <ol v-else>
      <li v-for="log in ordered" :key="log.id">
        <strong>{{ ratingLabels[log.rating] }}</strong>
        <time :datetime="log.reviewedAt">{{
          formatter.format(new Date(log.reviewedAt))
        }}</time>
        <span v-if="log.nextReviewDate">下次复习 {{ log.nextReviewDate }}</span>
        <details v-if="log.answerCode">
          <summary>查看当时的作答</summary>
          <p v-if="log.questionTitleSnapshot" class="muted">
            {{ log.questionTitleSnapshot }}
          </p>
          <pre>{{ log.answerCode }}</pre>
        </details>
      </li>
    </ol>
  </section>
</template>

<style scoped>
ol {
  padding-left: 20px;
  margin-bottom: 0;
}
li + li {
  margin-top: 12px;
}
strong,
time,
li > span {
  margin-right: 10px;
}
time,
li > span {
  color: var(--cr-muted);
  font-size: 14px;
}
summary {
  cursor: pointer;
  color: var(--cr-primary);
}
</style>
