<script setup>
import { computed } from 'vue'
import { masteryLabels } from '../../domain/query/notebook.js'
import { languageLabels } from './notebookPresentation.js'
const props = defineProps({
  question: { type: Object, required: true },
  catalog: { type: Object, required: true },
  detail: { type: Object, required: true },
  edit: { type: Object, required: true },
  pending: Boolean,
})
defineEmits(['open', 'edit', 'requestDelete', 'setFavorite'])
const chapter = computed(() =>
  props.catalog.chapters.find((item) => item.id === props.question.chapterId),
)
const course = computed(() =>
  props.catalog.courses.find((item) => item.id === chapter.value?.courseId),
)
const tags = computed(() =>
  props.question.tagIds
    .map((id) => props.catalog.tags.find((tag) => tag.id === id)?.name)
    .filter(Boolean),
)
</script>

<template>
  <li class="question-item question-row">
    <div class="question-text">
      <RouterLink
        class="question-title"
        :to="detail"
        @click="$emit('open', question.id)"
        >{{ question.title }}</RouterLink
      >
      <div class="meta muted">
        <span>{{
          [course?.name, chapter?.name].filter(Boolean).join(' / ')
        }}</span>
        <span>{{ languageLabels[question.language] }}</span>
        <span :class="['status', question.mastery]">{{
          masteryLabels[question.mastery]
        }}</span>
        <span v-if="question.nextReviewDate"
          >复习 {{ question.nextReviewDate }}</span
        >
      </div>
      <div v-if="tags.length" class="tags">
        <span v-for="tag in tags.slice(0, 2)" :key="tag" class="pill">{{
          tag
        }}</span>
        <details v-if="tags.length > 2">
          <summary :aria-label="`展开其余 ${tags.length - 2} 个标签`">
            +{{ tags.length - 2 }}
          </summary>
          <span v-for="tag in tags.slice(2)" :key="tag" class="pill">{{
            tag
          }}</span>
        </details>
      </div>
    </div>
    <div class="actions">
      <button
        class="btn secondary"
        type="button"
        :aria-pressed="question.favorite"
        :disabled="pending"
        :aria-label="
          question.favorite
            ? `取消收藏 ${question.title}`
            : `收藏 ${question.title}`
        "
        @click.stop="$emit('setFavorite', question.id, !question.favorite)"
      >
        {{ question.favorite ? '★ 已收藏' : '☆ 收藏' }}
      </button>
      <RouterLink
        class="btn secondary"
        :to="edit"
        @click.stop="$emit('edit', question.id)"
        >编辑</RouterLink
      >
      <button
        class="btn secondary delete"
        type="button"
        :aria-label="`删除 ${question.title}`"
        @click.stop="$emit('requestDelete', question)"
      >
        删除
      </button>
    </div>
  </li>
</template>

<style scoped>
.question-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
}
.question-row:last-child {
  border-bottom: 0;
}
.question-text {
  flex: 1 1 240px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.question-title {
  font-size: 17px;
  font-weight: 750;
}
.meta,
.tags,
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}
.meta {
  margin-top: 5px;
  font-size: 14px;
}
.status {
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
  padding: 1px 7px;
  border-radius: 6px;
}
.status.weak,
.delete {
  color: var(--cr-danger);
}
.status.mastered {
  color: var(--cr-success);
}
.tags {
  margin-top: 4px;
}
.pill {
  margin: 2px 0;
  overflow-wrap: anywhere;
  max-width: 100%;
}
summary {
  cursor: pointer;
  color: var(--cr-primary);
}
.actions .btn {
  padding: 5px 10px;
  font-size: 14px;
  white-space: nowrap;
}
</style>
