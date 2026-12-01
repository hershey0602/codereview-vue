<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useNotebookStore } from '../stores/notebook.js'
import BaseButton from '../components/common/BaseButton.vue'
const route = useRoute(),
  notebook = useNotebookStore(),
  error = ref('')
const editing = computed(() => route.name === 'question-edit')
const exists = computed(
  () => !editing.value || notebook.questionById(route.params.questionId),
)
async function checkWrite() {
  const result = await notebook.createQuestion({}, crypto.randomUUID())
  if (!result.ok) error.value = result.error.message
}
</script>
<template>
  <section>
    <h1 tabindex="-1">
      {{ exists ? (editing ? '编辑错题' : '新建错题') : '题目不存在或已删除' }}
    </h1>
    <div v-if="exists" class="card">
      <h2>录入页骨架</h2>
      <p>
        B 在 G1
        实现独立草稿、字段校验及保存流程。这里可检查公共写接口的失败反馈。
      </p>
      <BaseButton @click="checkWrite">检查写接口占位</BaseButton>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
    <RouterLink :to="{ name: 'notebook' }">返回错题本</RouterLink>
  </section>
</template>
