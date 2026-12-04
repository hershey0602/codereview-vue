<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useNotebookStore } from '../stores/notebook.js'
import { useWorkspaceStore } from '../stores/workspace.js'
import { useUiStore } from '../stores/ui.js'
import { masteryLabels } from '../domain/query/notebook.js'
import {
  notebookLocation,
  languageLabels,
  difficultyLabels,
} from '../components/notebook/notebookPresentation.js'
import { useFavorite } from '../components/notebook/useFavorite.js'
import DeleteQuestionDialog from '../components/notebook/DeleteQuestionDialog.vue'
import BaseButton from '../components/common/BaseButton.vue'
import StatementContent from '../components/detail/StatementContent.vue'
import CodeCompare from '../components/detail/CodeCompare.vue'
import ReviewTimeline from '../components/detail/ReviewTimeline.vue'
import QuestionAiAssistant from '../components/ai/QuestionAiAssistant.vue'

const route = useRoute()
const router = useRouter()
const workspace = useWorkspaceStore()
const notebook = useNotebookStore()
const ui = useUiStore()
const { pending, error, setFavorite } = useFavorite()
const deleting = ref(null)
const question = computed(() => notebook.questionById(route.params.questionId))
const chapter = computed(() =>
  workspace.db.chapters.find((item) => item.id === question.value?.chapterId),
)
const course = computed(() =>
  workspace.db.courses.find((item) => item.id === chapter.value?.courseId),
)
const tags = computed(
  () =>
    question.value?.tagIds
      .map((id) => workspace.db.tags.find((tag) => tag.id === id))
      .filter(Boolean) ?? [],
)
const logs = computed(() =>
  workspace.db.reviewLogs.filter(
    (log) => log.questionId === route.params.questionId,
  ),
)
const stateQuery = ref(null)
watch(
  () => route.fullPath,
  () => {
    if (route.name === 'question-detail')
      stateQuery.value = router.options.history.state?.notebookQuery
  },
  { immediate: true },
)
const list = computed(() => notebookLocation(stateQuery.value, workspace.db))
const edit = computed(() => ({
  name: 'question-edit',
  params: { questionId: route.params.questionId },
  query: {
    returnTo: router.resolve({
      name: 'question-detail',
      params: route.params,
      query: list.value.query,
    }).fullPath,
  },
}))
const review = computed(() => ({
  name: 'review',
  query: { mode: 'single', questionId: question.value.id },
}))
const practice = computed(() => ({
  name: 'practice',
  query: {
    ...(tags.value.length
      ? { mode: 'tag', tagId: tags.value[0].id }
      : { mode: 'chapter', chapterId: question.value.chapterId }),
    sourceQuestionId: question.value.id,
  },
}))

watch([() => route.params.questionId, () => workspace.importEpoch], () => {
  deleting.value = null
  error.value = ''
})
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    ui.notify({ level: 'success', message: '代码已复制' })
  } catch {
    ui.notify({
      level: 'error',
      message: '剪贴板不可用，可选择代码后手动复制。',
    })
  }
}
function deleted() {
  deleting.value = null
  ui.notify({ level: 'success', message: '错题已删除' })
  router.replace(list.value)
}
</script>

<template>
  <section>
    <RouterLink :to="list">返回错题本</RouterLink>
    <p v-if="!workspace.ready" role="status">正在载入错题…</p>
    <div v-else-if="workspace.initializationError" class="card" role="alert">
      <p>{{ workspace.initializationError.message }}</p>
      <BaseButton @click="ui.openDialog('backup')">打开备份与恢复</BaseButton>
    </div>
    <div v-else-if="!question" class="card">
      <h1 tabindex="-1">题目不存在或已删除</h1>
    </div>
    <template v-else>
      <div class="detail-heading">
        <p class="muted">
          {{ [course?.name, chapter?.name].filter(Boolean).join(' / ') }}
        </p>
        <h1 tabindex="-1">{{ question.title }}</h1>
        <div class="meta">
          <span>{{ languageLabels[question.language] }}</span>
          <span>{{ difficultyLabels[question.difficulty] }}</span>
          <span class="pill">{{ masteryLabels[question.mastery] }}</span>
          <span v-if="question.nextReviewDate"
            >下次复习 {{ question.nextReviewDate }}</span
          >
        </div>
        <div v-if="tags.length" class="tags">
          <span v-for="tag in tags" :key="tag.id" class="pill">{{
            tag.name
          }}</span>
        </div>
        <div class="detail-actions">
          <RouterLink class="btn" :to="review">开始复习</RouterLink>
          <RouterLink class="btn soft" :to="practice">强化训练</RouterLink>
          <BaseButton
            variant="secondary"
            :loading="pending.has(question.id)"
            :aria-pressed="question.favorite"
            @click="setFavorite(question.id, !question.favorite)"
            >{{ question.favorite ? '取消收藏' : '收藏' }}</BaseButton
          >
          <RouterLink class="btn secondary" :to="edit">编辑</RouterLink>
          <BaseButton
            variant="secondary"
            class="delete"
            @click="deleting = question"
            >删除</BaseButton
          >
        </div>
        <p v-if="error" class="delete" role="alert">{{ error }}</p>
      </div>
      <StatementContent :question="question" />
      <CodeCompare :key="question.id" :question="question" @copy="copy" />
      <section class="card">
        <h2>笔记</h2>
        <p v-if="question.note" class="note">{{ question.note }}</p>
        <p v-else class="muted">还没有笔记，可编辑补充。</p>
      </section>
      <ReviewTimeline :logs="logs" />
      <QuestionAiAssistant :key="question.id" :question-id="question.id" />
    </template>
    <DeleteQuestionDialog
      :question="deleting"
      @cancel="deleting = null"
      @deleted="deleted"
    />
  </section>
</template>

<style scoped>
.detail-heading {
  margin-top: 14px;
}
h1 {
  overflow-wrap: anywhere;
}
.detail-heading > p {
  margin: 5px 0 8px;
}
.meta,
.tags,
.detail-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.meta {
  margin-top: 6px;
  color: var(--cr-muted);
  font-size: 14px;
}
.pill {
  margin: 0;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.tags {
  margin-top: 9px;
}
.detail-actions {
  margin-top: 14px;
}
.delete {
  color: var(--cr-danger);
}
.note {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
