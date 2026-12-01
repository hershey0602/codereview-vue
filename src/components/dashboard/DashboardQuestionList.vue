<script setup>
import AppIcon from '../common/AppIcon.vue'
defineProps({
  questions: { type: Array, default: () => [] },
  catalog: { type: Object, required: true },
  today: { type: String, default: '' },
})
const status = { weak: '待加强', learning: '学习中', mastered: '已掌握' }
</script>
<template>
  <div
    v-for="question in questions"
    :key="question.id"
    class="dashboard-question"
  >
    <RouterLink
      :to="{ name: 'question-detail', params: { questionId: question.id } }"
      class="question-symbol"
      aria-label="查看错题"
      ><AppIcon name="code"
    /></RouterLink>
    <div class="question-copy">
      <RouterLink
        :to="{ name: 'question-detail', params: { questionId: question.id } }"
        >{{ question.title }}</RouterLink
      >
      <p>
        {{
          catalog.courses.find(
            (c) =>
              c.id ===
              catalog.chapters.find((ch) => ch.id === question.chapterId)
                ?.courseId,
          )?.name
        }}
        /
        {{ catalog.chapters.find((ch) => ch.id === question.chapterId)?.name }}
        <span v-if="question.tagIds.length">
          ·
          {{
            catalog.tags.find((t) => t.id === question.tagIds[0])?.name
          }}</span
        >
      </p>
    </div>
    <div class="question-status">
      <span class="mastery" :class="question.mastery">{{
        status[question.mastery]
      }}</span><small v-if="question.mastery !== 'mastered'">{{
        question.nextReviewDate < today
          ? '已逾期'
          : question.nextReviewDate === today
            ? '今天复习'
            : `${question.nextReviewDate} 复习`
      }}</small>
    </div>
  </div>
</template>
<style scoped>
.dashboard-question {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 16px 24px;
  border-top: 1px solid var(--cr-border);
}
.question-symbol {
  width: 35px;
  height: 38px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 8px;
  background: var(--cr-primary-soft);
}
.question-copy {
  min-width: 0;
  flex: 1;
}
.question-copy > a {
  font-size: 14px;
  color: var(--cr-text);
  font-weight: 600;
  overflow-wrap: anywhere;
}
.question-copy p {
  font-size: 12px;
  color: var(--cr-muted);
  margin: 4px 0 0;
  overflow-wrap: anywhere;
}
.question-status {
  text-align: right;
  flex-shrink: 0;
}
.mastery {
  display: inline-block;
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 5px;
}
.weak {
  background: #fff4e6;
  color: var(--cr-warning);
}
.learning {
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
}
.mastered {
  background: #eaf7f1;
  color: var(--cr-success);
}
.question-status small {
  display: block;
  font-size: 12px;
  color: var(--cr-muted);
  margin-top: 4px;
}
@media (max-width: 767px) {
  .dashboard-question {
    padding: 16px;
    gap: 8px;
  }
  .question-symbol {
    display: none;
  }
}
</style>
