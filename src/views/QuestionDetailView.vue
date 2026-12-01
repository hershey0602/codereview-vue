<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useNotebookStore } from '../stores/notebook.js'
import SyntaxCodeEditor from '../components/common/SyntaxCodeEditor.vue'
import QuestionAiAssistant from '../components/ai/QuestionAiAssistant.vue'
const route = useRoute(),
  notebook = useNotebookStore()
const question = computed(() => notebook.questionById(route.params.questionId))
</script>
<template>
  <section>
    <template v-if="question"
      ><h1 tabindex="-1">{{ question.title }}</h1>
      <p class="muted">G0 详情骨架 · B 在 G1 接手</p>
      <div class="card">
        <h2>题面 · 开发样例</h2>
        <p>{{ question.description }}</p>
        <pre>{{ question.sampleInput }}</pre>
        <pre>{{ question.sampleOutput }}</pre>
      </div>
      <SyntaxCodeEditor
        :model-value="question.referenceCode"
        :language="question.language"
        readonly
        label="参考代码" />
      <div class="card">
        <h2>笔记</h2>
        <pre>{{ question.note }}</pre>
      </div>
      <QuestionAiAssistant :question-id="question.id" /></template
    ><template v-else><h1 tabindex="-1">题目不存在或已删除</h1></template
    ><RouterLink :to="{ name: 'notebook' }">返回错题本</RouterLink>
  </section>
</template>
