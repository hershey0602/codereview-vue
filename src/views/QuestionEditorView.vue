<script setup>
import { computed, ref, watch } from 'vue'
import {
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
  useRouter,
} from 'vue-router'
import { useWorkspaceStore } from '../stores/workspace.js'
import { useNotebookStore } from '../stores/notebook.js'
import { useUiStore } from '../stores/ui.js'
import { useDirtyGuard } from '../composables/useDirtyGuard.js'
import { validateNotebookInput } from '../domain/commands/notebook.js'
import { parseNotebookQuery } from '../domain/query/notebook.js'
import QuestionForm from '../components/editor/QuestionForm.vue'
import DirectoryCreateDialog from '../components/notebook/DirectoryCreateDialog.vue'
import BaseButton from '../components/common/BaseButton.vue'
import {
  createCommandIntent,
  editorOrigin,
  notebookLocation,
} from '../components/notebook/notebookPresentation.js'

const route = useRoute()
const router = useRouter()
const workspace = useWorkspaceStore()
const notebook = useNotebookStore()
const ui = useUiStore()
const editing = computed(() => route.name === 'question-edit')
const questionId = computed(() =>
  editing.value ? route.params.questionId : null,
)
const question = computed(() => notebook.questionById(questionId.value))
const origin = computed(() =>
  editorOrigin(router, route.query, questionId.value),
)
const backToList = computed(() =>
  notebookLocation(
    origin.value?.name === 'notebook' ||
      origin.value?.name === 'question-detail'
      ? origin.value.query
      : {},
    workspace.db,
  ),
)
const draft = ref(null)
const saving = ref(false)
const errors = ref({})
const failure = ref('')
const dialog = ref('')
const stale = ref(false)
const formKey = ref(0)
let intent = createCommandIntent()
const preferredCourse = computed(
  () =>
    workspace.db.chapters.find(
      (chapter) => chapter.id === draft.value?.chapterId,
    )?.courseId ??
    parseNotebookQuery(backToList.value.query, workspace.db).filter.courseId ??
    '',
)

function initializeDraft() {
  const chapterId = workspace.db.chapters.some(
    (chapter) => chapter.id === route.query.chapterId,
  )
    ? route.query.chapterId
    : ''
  const blank = {
    title: '',
    chapterId,
    tagIds: [],
    language: 'javascript',
    difficulty: 'medium',
    rawStatement: '',
    description: '',
    sampleInput: '',
    sampleOutput: '',
    images: [],
    mergedImage: null,
    wrongCode: '',
    referenceCode: '',
    note: '',
  }
  const source = question.value
  draft.value = {
    ...Object.fromEntries(
      Object.entries(blank).map(([key, value]) => [
        key,
        source ? JSON.parse(JSON.stringify(source[key])) : value,
      ]),
    ),
    dirty: false,
  }
  errors.value = {}
  failure.value = ''
  stale.value = false
  dialog.value = ''
  intent = createCommandIntent()
  formKey.value++
}
watch(
  [questionId, () => route.query.chapterId, () => workspace.ready],
  initializeDraft,
  { immediate: true },
)
watch(
  () => workspace.importEpoch,
  () => {
    dialog.value = ''
    if (draft.value?.dirty || saving.value) {
      stale.value = true
      failure.value =
        '错题库已恢复。当前草稿仍在，此页面暂停保存。请复制需要保留的内容后重新进入。'
      return
    }
    initializeDraft()
  },
)
onBeforeRouteLeave(() => !saving.value)
const { confirmLeave } = useDirtyGuard(() => !!draft.value?.dirty)
onBeforeRouteUpdate((to, from) => {
  if (
    to.name === from.name &&
    to.params.questionId === from.params.questionId &&
    to.query.chapterId === from.query.chapterId
  )
    return true
  return !saving.value && confirmLeave()
})

function changed(next) {
  if (saving.value) return
  const old = draft.value
  errors.value = Object.fromEntries(
    Object.entries(errors.value).filter(
      ([field]) =>
        JSON.stringify(old[field]) === JSON.stringify(next[field]) &&
        !(field === 'description' && next.images.length !== old.images.length),
    ),
  )
  draft.value = next
}
function directoryCreated(kind, item) {
  dialog.value = ''
  if (kind === 'chapter')
    changed({ ...draft.value, chapterId: item.id, dirty: true })
  else if (!draft.value.tagIds.includes(item.id)) {
    if (draft.value.tagIds.length < 10)
      changed({
        ...draft.value,
        tagIds: [...draft.value.tagIds, item.id],
        dirty: true,
      })
    else
      ui.notify({
        level: 'success',
        message: '标签已可使用。当前错题已选满 10 个标签。',
      })
  }
}
function cancel() {
  if (saving.value) return
  const to = origin.value
  if (to?.name === 'question-detail') {
    router.push({
      name: 'question-detail',
      params: { questionId: questionId.value },
      state: { notebookQuery: backToList.value.query },
    })
  } else if (to?.name === 'dashboard') router.push({ name: 'dashboard' })
  else router.push(backToList.value)
}

async function save() {
  if (saving.value || stale.value) return
  const id = questionId.value
  const input = { ...draft.value }
  delete input.dirty
  const fieldErrors = validateNotebookInput(input, workspace.db)
  errors.value = fieldErrors
  failure.value = ''
  if (Object.keys(fieldErrors).length) return
  const epoch = workspace.importEpoch
  const commandId = intent({ id, input })
  saving.value = true
  try {
    const result = id
      ? await notebook.updateQuestion(id, input, commandId)
      : await notebook.createQuestion(input, commandId)
    if (epoch !== workspace.importEpoch || questionId.value !== id) return
    if (!result.ok) {
      errors.value = result.error.fieldErrors ?? {}
      failure.value =
        result.error.code === 'STORAGE_FULL'
          ? `${result.error.message} 可减少截图后重试，当前草稿会保留。`
          : result.error.message
      return
    }
    draft.value.dirty = false
    const filter = parseNotebookQuery(
      backToList.value.query,
      workspace.db,
    ).filter
    const visible = notebook
      .filterQuestions(filter)
      .some((item) => item.id === result.value.data.id)
    ui.notify({
      level: 'success',
      message: visible ? '错题已保存' : '已保存，可清除筛选查看',
    })
  } catch {
    failure.value = '保存未完成，请重试。当前草稿会保留。'
    return
  } finally {
    saving.value = false
  }
  await router.push(backToList.value)
}
</script>

<template>
  <section>
    <button
      class="btn secondary"
      type="button"
      :disabled="saving"
      @click="cancel"
    >
      返回错题本
    </button>
    <h1 tabindex="-1">{{ editing ? '编辑错题' : '新建错题' }}</h1>
    <p v-if="!workspace.ready" role="status">正在载入错题…</p>
    <div v-else-if="workspace.initializationError" role="alert">
      <p>{{ workspace.initializationError.message }}</p>
      <BaseButton @click="ui.openDialog('backup')">打开备份与恢复</BaseButton>
    </div>
    <p v-else-if="editing && !question && !stale" class="card">
      题目不存在或已删除。
    </p>
    <template v-else-if="draft">
      <p v-if="failure" class="failure" role="alert">{{ failure }}</p>
      <QuestionForm
        :key="formKey"
        :model-value="draft"
        :catalog="workspace.db"
        :errors="errors"
        :saving="saving"
        @update:model-value="changed"
        @submit="save"
        @cancel="cancel"
        @create-chapter="dialog = 'chapter'"
        @create-tag="dialog = 'tag'"
      />
      <DirectoryCreateDialog
        :kind="dialog"
        :catalog="workspace.db"
        :preferred-course="preferredCourse"
        @cancel="dialog = ''"
        @created="directoryCreated"
      />
    </template>
  </section>
</template>

<style scoped>
h1 {
  margin-top: 12px;
}
.failure {
  border-left: 3px solid var(--cr-danger);
  background: var(--cr-surface);
  color: var(--cr-danger);
  padding: 10px 14px;
}
</style>
