<script setup>
import { useWorkspaceStore } from '../stores/workspace.js'
const workspace = useWorkspaceStore()
</script>
<template>
  <section>
    <div class="row">
      <h1 tabindex="-1">我的错题本</h1>
      <RouterLink class="btn" :to="{ name: 'question-create' }"
        >新建错题</RouterLink
      >
    </div>
    <p class="muted">G0 页面骨架 · B 在 G1 实现搜索、筛选、排序与目录管理。</p>
    <div class="card">
      <h2>开发样例 · 全部题目</h2>
      <div
        v-for="q in workspace.db.questions"
        :key="q.id"
        class="question-item row"
      >
        <RouterLink
          :to="{ name: 'question-detail', params: { questionId: q.id } }"
          >{{ q.title }}</RouterLink><RouterLink
          :to="{ name: 'question-edit', params: { questionId: q.id } }"
          >编辑</RouterLink
        >
      </div>
    </div>
  </section>
</template>
