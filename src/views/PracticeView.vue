<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useWorkspaceStore } from '../stores/workspace.js'
import { usePracticeStore } from '../stores/practice.js'
import { useAiStore } from '../stores/ai.js'
import { parsePracticeQuery } from '../domain/query/session.js'
import { validCode } from '../domain/reviewRules.js'
import ExerciseAnswer from '../components/practice/ExerciseAnswer.vue'
import ExerciseCard from '../components/practice/ExerciseCard.vue'
import PracticeStatusSelector from '../components/practice/PracticeStatusSelector.vue'
import AiGenerateForm from '../components/practice/AiGenerateForm.vue'
import BaseDialog from '../components/common/BaseDialog.vue'
import EmptyState from '../components/common/EmptyState.vue'
import { useSessionGuard } from '../components/review/useSessionGuard.js'
import '../components/review/session.css'
const workspace = useWorkspaceStore(),
  practice = usePracticeStore(),
  ai = useAiStore(),
  route = useRoute()
const mode = ref('tag'),
  courseId = ref(''),
  sourceQuestionId = ref(null),
  notice = ref(''),
  error = ref(null)
const filter = ref({
  mode: 'tag',
  tagIds: [],
  chapterId: null,
  q: '',
  sort: 'created-desc',
})
const aiInput = ref({
  tagIds: [],
  chapterId: null,
  sourceQuestionId: null,
  language: 'javascript',
  difficulty: 'medium',
  direction: 'same',
  count: 1,
})
const requestId = ref(null)
const labels = { needs_work: '需加强', partial: '部分理解', understood: '理解' }
const guard = useSessionGuard(
  () => !!practice.attempt?.code && !practice.attempt.submittedLogId,
  () => !!practice.attempt?.pending,
  () => practice.exitAttempt(),
)
const chapters = computed(() =>
  workspace.db.chapters.filter(
    (c) => !courseId.value || c.courseId === courseId.value,
  ),
)
const exercises = computed(() => {
  if (mode.value === 'ai') return practice.generatedExercises
  const matches = practice.findExercises({ ...filter.value, mode: mode.value })
  if (mode.value !== 'chapter' || !courseId.value) return matches
  const chapterIds = new Set(chapters.value.map((chapter) => chapter.id))
  return matches.filter((exercise) => chapterIds.has(exercise.chapterId))
})
const activeSourceId = computed(() =>
  practice.attempt ? practice.attempt.sourceQuestionId : sourceQuestionId.value,
)
const source = computed(() =>
  workspace.db.questions.find((q) => q.id === activeSourceId.value),
)
function report(response) {
  error.value = response.ok ? null : response.error
  if (!response.ok && response.error.fieldErrors)
    document.querySelector('[aria-label="训练代码"]')?.focus()
}
function begin(exerciseId) {
  report(
    practice.startAttempt({
      exerciseId,
      sourceQuestionId:
        (mode.value === 'ai'
          ? aiInput.value.sourceQuestionId
          : sourceQuestionId.value) ?? undefined,
    }),
  )
}
async function submit() {
  report(await practice.submitStatus())
}
function cancelGeneration() {
  if (requestId.value) ai.cancel(requestId.value)
}
async function generate() {
  if (requestId.value) return
  const token = crypto.randomUUID()
  requestId.value = token
  error.value = null
  const response = await ai.generateExercises(aiInput.value, token)
  if (requestId.value !== token) return
  requestId.value = null
  if (response.ok) practice.generatedExercises = response.value
  report(response)
}
function setMode(value) {
  cancelGeneration()
  mode.value = value
  error.value = null
}
function clearFilters() {
  filter.value = {
    mode: mode.value,
    tagIds: [],
    chapterId: null,
    q: '',
    sort: 'created-desc',
  }
  courseId.value = ''
}
watch(courseId, () => {
  if (!chapters.value.some((c) => c.id === filter.value.chapterId))
    filter.value.chapterId = null
})
watch(
  () => route.query,
  (query) => {
    const parsed = parsePracticeQuery(query, workspace.db)
    notice.value = parsed.warnings.join('；')
    if (practice.attempt) return
    mode.value = parsed.mode
    sourceQuestionId.value = parsed.sourceQuestionId
    filter.value.tagIds = parsed.tagId ? [parsed.tagId] : []
    filter.value.chapterId = parsed.chapterId
    courseId.value =
      workspace.db.chapters.find((c) => c.id === parsed.chapterId)?.courseId ??
      ''
    const q = workspace.db.questions.find(
      (item) => item.id === parsed.sourceQuestionId,
    )
    aiInput.value = {
      ...aiInput.value,
      tagIds: parsed.tagId ? [parsed.tagId] : (q?.tagIds.slice(0, 3) ?? []),
      chapterId: parsed.chapterId ?? q?.chapterId ?? null,
      sourceQuestionId: parsed.sourceQuestionId,
      language: q?.language ?? 'javascript',
      difficulty: q?.difficulty ?? 'medium',
    }
  },
  { immediate: true },
)
watch(
  () => workspace.importEpoch,
  () => {
    cancelGeneration()
    requestId.value = null
    sourceQuestionId.value = null
    aiInput.value = {
      ...aiInput.value,
      tagIds: [],
      chapterId: null,
      sourceQuestionId: null,
    }
    filter.value = {
      mode: 'tag',
      tagIds: [],
      chapterId: null,
      q: '',
      sort: 'created-desc',
    }
  },
)
onMounted(() => {
  practice.loadExercises()
  ai.refreshCapabilities()
})
onBeforeUnmount(cancelGeneration)
</script>
<template>
  <section class="session-page">
    <h1 tabindex="-1">强化训练</h1>
    <p class="muted">当前支持参考实现对照与自评，尚未接入自动判题。</p>
    <p v-if="notice" role="status" class="session-notice">{{ notice }}</p>
    <p v-if="error || practice.error" role="alert" class="session-alert">
      {{ (error || practice.error).message }}
    </p>
    <p v-if="!workspace.ready" role="status">正在加载学习记录…</p>
    <section
      v-else-if="workspace.initializationError"
      class="session-alert"
      role="alert"
    >
      {{ workspace.initializationError.message }}
      <p>请通过顶部备份入口检查或恢复数据。</p>
    </section>
    <template v-else-if="practice.attempt">
      <div class="session-toolbar">
        <button
          type="button"
          class="btn secondary"
          :disabled="practice.attempt.pending"
          @click="guard.exit"
        >
          返回查找
        </button>
        <RouterLink
          v-if="source"
          :to="{ name: 'question-detail', params: { questionId: source.id } }"
          >返回原题</RouterLink
        >
      </div>
      <p
        v-if="practice.attempt.sourceQuestionId && !source"
        class="session-notice"
      >
        来源错题已删除，请返回查找重新开始。
      </p>
      <section
        v-if="practice.attempt.submittedLogId"
        class="session-section"
        aria-label="训练结果"
      >
        <h2>训练状态已保存</h2>
        <p>
          {{ practice.result.data.exerciseSnapshot.title }} ·
          {{ labels[practice.result.data.selfRating] }}
        </p>
        <p>代码已保存</p>
        <div class="session-toolbar">
          <button type="button" class="btn" @click="practice.exitAttempt">
            继续训练
          </button>
          <button
            type="button"
            class="btn secondary"
            @click="begin(practice.attempt.exerciseId)"
          >
            重新训练
          </button>
          <RouterLink :to="{ name: 'analytics' }">学习分析</RouterLink>
          <RouterLink
            v-if="source"
            :to="{
              name: 'review',
              query: { mode: 'single', questionId: source.id },
            }"
            >回到原题复习</RouterLink
          >
        </div>
        <p class="muted">重新训练会记录为新的一次尝试。</p>
      </section>
      <ExerciseAnswer
        :exercise="practice.currentExercise"
        :code="practice.attempt.code"
        :revealed="practice.attempt.revealed"
        :submitted="
          !!practice.attempt.submittedLogId || practice.attempt.pending
        "
        @update:code="report(practice.setCode($event))"
        @request-reveal="report(practice.revealReference())"
      />
      <PracticeStatusSelector
        v-if="!practice.attempt.submittedLogId"
        :model-value="practice.attempt.selfRating"
        :disabled="
          !practice.attempt.revealed || !validCode(practice.attempt.code)
        "
        :pending="practice.attempt.pending"
        @update:model-value="report(practice.setRating($event))"
        @submit="submit"
      />
    </template>
    <template v-else>
      <div class="session-tabs" aria-label="训练入口">
        <button
          v-for="[value, label] in [
            ['tag', '按标签查找'],
            ['chapter', '按章节查找'],
            ['ai', 'AI出题'],
          ]"
          :key="value"
          type="button"
          :aria-pressed="mode === value"
          @click="setMode(value)"
        >
          {{ label }}
        </button>
      </div>
      <section class="session-section">
        <AiGenerateForm
          v-if="mode === 'ai'"
          v-model="aiInput"
          :catalog="workspace.db"
          :pending="!!requestId"
          :availability="ai.availability"
          @generate="generate"
          @cancel="cancelGeneration"
        />
        <template v-else>
          <div class="session-toolbar">
            <label
              >搜索题目<input
                v-model="filter.q"
                type="search"
                maxlength="100"
                placeholder="搜索题目名称"
            /></label>
            <label
              >排序<select v-model="filter.sort">
                <option value="created-desc">最近入库</option>
                <option value="title-asc">题名排序</option>
              </select></label
            >
            <button type="button" class="btn secondary" @click="clearFilters">
              清除筛选
            </button>
          </div>
          <fieldset v-if="mode === 'tag'">
            <legend>考点标签</legend>
            <label v-for="tag in workspace.db.tags" :key="tag.id">
              <input
                v-model="filter.tagIds"
                type="checkbox"
                :value="tag.id"
              />{{ tag.name }}
            </label>
          </fieldset>
          <div v-else class="session-columns">
            <label
              >课程<select v-model="courseId">
                <option value="">全部课程</option>
                <option
                  v-for="course in workspace.db.courses"
                  :key="course.id"
                  :value="course.id"
                >
                  {{ course.name }}
                </option>
              </select></label
            >
            <label
              >章节<select v-model="filter.chapterId">
                <option :value="null">全部章节</option>
                <option
                  v-for="chapter in chapters"
                  :key="chapter.id"
                  :value="chapter.id"
                >
                  {{
                    workspace.db.courses.find((c) => c.id === chapter.courseId)
                      ?.name
                  }}
                  / {{ chapter.name }}
                </option>
              </select></label
            >
          </div>
          <p v-if="practice.loading" role="status">正在读取题库…</p>
          <button
            v-if="practice.error"
            type="button"
            class="btn secondary"
            :disabled="practice.loading"
            @click="practice.loadExercises"
          >
            重新读取题库
          </button>
        </template>
      </section>
      <p v-if="requestId" role="status">正在生成编程题…</p>
      <p v-if="exercises.length" class="muted">
        {{ exercises.length }} 道编程题
      </p>
      <div class="session-columns">
        <ExerciseCard
          v-for="exercise in exercises"
          :key="exercise.id"
          :exercise="exercise"
          :chapter-name="
            workspace.db.chapters.find((c) => c.id === exercise.chapterId)?.name
          "
          :tag-names="
            exercise.tagIds
              .map((id) => workspace.db.tags.find((t) => t.id === id)?.name)
              .filter(Boolean)
          "
          @start="begin"
        />
      </div>
      <EmptyState
        v-if="!exercises.length && !practice.loading && !requestId"
        :title="
          mode === 'ai'
            ? '尚未生成编程题'
            : practice.exercises.length
              ? '没有符合条件的题目'
              : '题库暂无编程题'
        "
        :description="
          mode === 'ai'
            ? '也可以返回按标签或章节查找。'
            : '可调整筛选条件，或稍后重新读取题库。'
        "
      />
    </template>
    <BaseDialog
      v-if="guard.open.value"
      v-model="guard.open.value"
      title="离开当前训练？"
    >
      <p>尚未提交的代码不会保存。</p>
      <div class="session-toolbar">
        <button
          type="button"
          class="btn secondary"
          @click="guard.decide(false)"
        >
          继续作答
        </button>
        <button type="button" class="btn danger" @click="guard.decide(true)">
          离开
        </button>
      </div>
    </BaseDialog>
  </section>
</template>
