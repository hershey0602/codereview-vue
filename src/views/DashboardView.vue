<script setup>
import { useWorkspaceStore } from '../stores/workspace.js'
const workspace = useWorkspaceStore()
</script>
<template>
  <section>
    <div class="row">
      <div>
        <p class="muted">每一次复盘，都是新的进步</p>
        <h1 tabindex="-1">学习总览</h1>
      </div>
      <RouterLink class="btn" :to="{ name: 'question-create' }"
        >＋ 新建错题</RouterLink
      >
    </div>
    <div class="card">
      <h2>知识地图 · 开发样例</h2>
      <p class="muted">A 在 G1 接手总览搜索、计数与指标。</p>
      <div class="grid">
        <RouterLink
          v-for="chapter in workspace.db.chapters"
          :key="chapter.id"
          class="placeholder"
          :to="{ name: 'notebook', query: { chapterId: chapter.id } }"
          ><h3>{{ chapter.name }}</h3>
          <small>{{
            workspace.db.courses.find((c) => c.id === chapter.courseId)?.name
          }}</small></RouterLink
        >
      </div>
      <RouterLink
        v-for="tag in workspace.db.tags"
        :key="tag.id"
        class="pill"
        :to="{ name: 'notebook', query: { tagIds: tag.id } }"
        >{{ tag.name }}</RouterLink
      >
    </div>
    <div class="card">
      <h2>共同样例题目</h2>
      <p>以下内容直接读取统一 fixture。</p>
      <div
        v-for="q in workspace.db.questions"
        :key="q.id"
        class="question-item"
      >
        <RouterLink
          :to="{ name: 'question-detail', params: { questionId: q.id } }"
          >{{ q.title }}</RouterLink
        >
      </div>
    </div>
    <RouterLink class="btn secondary" :to="{ name: 'review' }"
      >开始复习</RouterLink
    >
  </section>
</template>
