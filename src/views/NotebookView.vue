<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useNotebookStore } from '../stores/notebook.js'
import { useWorkspaceStore } from '../stores/workspace.js'
import { useUiStore } from '../stores/ui.js'
import {
  parseNotebookQuery,
  serializeNotebookFilter,
} from '../domain/query/notebook.js'
import QuestionFilters from '../components/notebook/QuestionFilters.vue'
import ChapterTree from '../components/notebook/ChapterTree.vue'
import QuestionRow from '../components/notebook/QuestionRow.vue'
import DeleteQuestionDialog from '../components/notebook/DeleteQuestionDialog.vue'
import DirectoryCreateDialog from '../components/notebook/DirectoryCreateDialog.vue'
import DirectoryManager from '../components/dashboard/DirectoryManager.vue'
import EmptyState from '../components/common/EmptyState.vue'
import BaseButton from '../components/common/BaseButton.vue'
import { useFavorite } from '../components/notebook/useFavorite.js'

const route = useRoute()
const router = useRouter()
const workspace = useWorkspaceStore()
const notebook = useNotebookStore()
const ui = useUiStore()
const { pending, error, setFavorite } = useFavorite()
const directoryOpen = ref(false)
const createTagOpen = ref(false)
const deleting = ref(null)
const filter = computed(
  () => parseNotebookQuery(route.query, workspace.db).filter,
)
const questions = computed(() => notebook.filterQuestions(filter.value))
const listQuery = computed(() => serializeNotebookFilter(filter.value))
const listPath = computed(
  () => router.resolve({ name: 'notebook', query: listQuery.value }).fullPath,
)
const createLocation = computed(() => ({
  name: 'question-create',
  query: {
    ...(filter.value.chapterId && { chapterId: filter.value.chapterId }),
    returnTo: listPath.value,
  },
}))
const detailLocation = (questionId) => ({
  name: 'question-detail',
  params: { questionId },
  state: { notebookQuery: listQuery.value },
})
const editLocation = (questionId) => ({
  name: 'question-edit',
  params: { questionId },
  query: { returnTo: listPath.value },
})
function changeFilter(fields) {
  router.replace({
    name: 'notebook',
    query: serializeNotebookFilter({ ...filter.value, ...fields }),
  })
}
function reset() {
  router.replace({ name: 'notebook' })
}
function questionDeleted() {
  deleting.value = null
  ui.notify({ level: 'success', message: '错题已删除' })
}
function tagCreated(_kind, tag) {
  createTagOpen.value = false
  changeFilter({ tagIds: [...new Set([...filter.value.tagIds, tag.id])] })
  ui.notify({ level: 'success', message: '该标签已应用到筛选' })
}
watch(
  () => workspace.importEpoch,
  () => {
    directoryOpen.value = false
    createTagOpen.value = false
    deleting.value = null
    error.value = ''
    changeFilter({})
  },
)
</script>

<template>
  <section>
    <header class="row">
      <h1 tabindex="-1">我的错题本</h1>
      <RouterLink class="btn" :to="createLocation">新建错题</RouterLink>
    </header>
    <p v-if="!workspace.ready" role="status">正在载入错题…</p>
    <div v-else-if="workspace.initializationError" class="card" role="alert">
      <p>{{ workspace.initializationError.message }}</p>
      <BaseButton @click="ui.openDialog('backup')">打开备份与恢复</BaseButton>
    </div>
    <div v-else class="notebook-grid">
      <ChapterTree
        :catalog="workspace.db"
        :filter="filter"
        :counts="notebook.chapterCounts"
        @select="changeFilter"
        @manage="directoryOpen = true"
      />
      <section class="card list-panel" aria-labelledby="notebook-results">
        <div class="row list-heading">
          <div class="switch" role="group" aria-label="错题范围">
            <button
              class="btn"
              :class="{ secondary: filter.favorite }"
              type="button"
              :aria-pressed="!filter.favorite"
              @click="changeFilter({ favorite: false })"
            >
              全部错题
            </button>
            <button
              class="btn"
              :class="{ secondary: !filter.favorite }"
              type="button"
              :aria-pressed="filter.favorite"
              @click="changeFilter({ favorite: true })"
            >
              收藏
            </button>
          </div>
          <h2 id="notebook-results" aria-live="polite">
            {{ questions.length }} 道错题
          </h2>
        </div>
        <QuestionFilters
          :model-value="filter"
          :catalog="workspace.db"
          @update:model-value="changeFilter"
          @reset="reset"
          @create-tag="createTagOpen = true"
        />
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <EmptyState
          v-if="!workspace.db.questions.length"
          title="还没有错题"
          description="记录第一道题，之后可以从详情开始复习。"
        >
          <RouterLink class="btn" :to="createLocation">新建错题</RouterLink>
        </EmptyState>
        <EmptyState
          v-else-if="!questions.length"
          title="没有符合条件的错题"
          description="调整搜索或清除筛选后再试。"
        >
          <BaseButton variant="secondary" @click="reset">清除筛选</BaseButton>
        </EmptyState>
        <ul v-else class="question-list">
          <QuestionRow
            v-for="question in questions"
            :key="question.id"
            :question="question"
            :catalog="workspace.db"
            :detail="detailLocation(question.id)"
            :edit="editLocation(question.id)"
            :pending="pending.has(question.id)"
            @set-favorite="setFavorite"
            @request-delete="deleting = $event"
          />
        </ul>
      </section>
    </div>
    <DirectoryManager v-model="directoryOpen" initial-kind="chapter" />
    <DirectoryCreateDialog
      :kind="createTagOpen ? 'tag' : ''"
      :catalog="workspace.db"
      @cancel="createTagOpen = false"
      @created="tagCreated"
    />
    <DeleteQuestionDialog
      :question="deleting"
      @cancel="deleting = null"
      @deleted="questionDeleted"
    />
  </section>
</template>

<style scoped>
.notebook-grid {
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr);
  align-items: start;
  gap: 20px;
}
.list-panel {
  min-width: 0;
}
.list-heading {
  margin-bottom: 16px;
}
.list-heading h2 {
  font-size: 14px;
  color: var(--cr-muted);
  font-weight: 600;
}
.switch {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.question-list {
  list-style: none;
  padding: 0;
  margin: 16px 0 0;
}
.error {
  color: var(--cr-danger);
}
@media (max-width: 870px) {
  .notebook-grid {
    display: block;
  }
  .list-panel {
    margin-top: 12px;
  }
}
</style>
