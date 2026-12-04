<script setup>
defineProps({
  exercise: { type: Object, required: true },
  chapterName: { type: String, default: '' },
  tagNames: { type: Array, default: () => [] },
})
defineEmits(['start'])
</script>
<template>
  <article class="exercise-item">
    <h3>{{ exercise.title }}</h3>
    <div class="session-meta">
      <span>{{ exercise.language }}</span><span>{{ exercise.difficulty }}</span>
      <span>{{ chapterName || '未归类' }}</span><span
        v-for="tag in tagNames"
        :key="tag"
        >{{ tag }}</span
      >
    </div>
    <p>{{ exercise.description }}</p>
    <p class="muted">
      {{
        exercise.sourceType === 'ai'
          ? 'AI生成·答案待核验'
          : exercise.verified
            ? '本地题目'
            : '本地题目·待核验'
      }}
    </p>
    <button type="button" class="btn" @click="$emit('start', exercise.id)">
      开始训练
    </button>
  </article>
</template>
<style scoped>
.exercise-item {
  padding: 20px;
  border: 1px solid var(--cr-border);
  border-radius: 8px;
  background: var(--cr-surface);
  min-width: 0;
}
h3,
p {
  overflow-wrap: anywhere;
}
</style>
