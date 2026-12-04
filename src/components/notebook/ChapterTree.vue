<script setup>
defineProps({
  catalog: { type: Object, required: true },
  filter: { type: Object, required: true },
  counts: { type: Object, required: true },
})
defineEmits(['select', 'manage'])
const startsOpen = !window.matchMedia?.('(max-width: 870px)').matches
</script>

<template>
  <details class="card tree" :open="startsOpen">
    <summary>课程与章节</summary>
    <nav aria-label="错题目录">
      <button
        type="button"
        :aria-pressed="!filter.chapterId && !filter.courseId"
        @click="$emit('select', { courseId: null, chapterId: null })"
      >
        全部课程
      </button>
      <ul>
        <li v-for="course in catalog.courses" :key="course.id">
          <button
            type="button"
            :aria-pressed="filter.courseId === course.id && !filter.chapterId"
            @click="$emit('select', { courseId: course.id, chapterId: null })"
          >
            {{ course.name }}
          </button>
          <ul class="chapters">
            <li
              v-for="chapter in catalog.chapters.filter(
                (item) => item.courseId === course.id,
              )"
              :key="chapter.id"
            >
              <button
                type="button"
                :aria-pressed="filter.chapterId === chapter.id"
                @click="
                  $emit('select', {
                    courseId: course.id,
                    chapterId: chapter.id,
                  })
                "
              >
                <span>{{ chapter.name }}</span>
                <span class="count">{{ counts[chapter.id] ?? 0 }}</span>
              </button>
            </li>
          </ul>
        </li>
      </ul>
    </nav>
    <button class="btn secondary" type="button" @click="$emit('manage')">
      管理课程、章节和标签
    </button>
  </details>
</template>

<style scoped>
.tree {
  padding: 14px;
}
summary {
  font-weight: 700;
  cursor: pointer;
  padding: 8px 4px;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.chapters {
  padding-left: 14px;
}
nav {
  margin: 10px 0 14px;
}
nav button {
  width: 100%;
  display: flex;
  justify-content: space-between;
  gap: 6px;
  padding: 8px;
  text-align: left;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--cr-text);
  overflow-wrap: anywhere;
}
nav button:hover,
nav button[aria-pressed='true'] {
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
}
.count {
  font-size: 13px;
  color: var(--cr-muted);
}
.tree > button {
  width: 100%;
  font-size: 14px;
}
</style>
