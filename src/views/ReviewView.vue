<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useWorkspaceStore } from '../stores/workspace.js'
import { useReviewStore } from '../stores/review.js'
import { parseReviewQuery } from '../domain/query/session.js'
import { validCode } from '../domain/reviewRules.js'
import ReviewCard from '../components/review/ReviewCard.vue'
import ReviewStatusSelector from '../components/review/ReviewStatusSelector.vue'
import QuestionAiAssistant from '../components/ai/QuestionAiAssistant.vue'
import BaseDialog from '../components/common/BaseDialog.vue'
import EmptyState from '../components/common/EmptyState.vue'
import { useSessionGuard } from '../components/review/useSessionGuard.js'
import '../components/review/session.css'
const workspace = useWorkspaceStore(),
  review = useReviewStore(),
  route = useRoute()
const start = ref({ mode: 'due' }),
  notice = ref(''),
  error = ref(null),
  assistant = ref(null)
const labels = { forgot: '没掌握', uncertain: '不熟练', mastered: '已掌握' }
const guard = useSessionGuard(
  () => !!review.session?.answerCode,
  () => !!review.session?.pending,
  () => review.exitSession(),
)
const finished = computed(() => review.session && !review.currentQuestion)
const lastWeak = computed(() =>
  [...review.results].reverse().find((r) => r.rating !== 'mastered'),
)
const trainingQuery = computed(() => {
  const log = lastWeak.value
  return log
    ? log.tagIdsSnapshot.length
      ? {
          mode: 'tag',
          tagId: log.tagIdsSnapshot[0],
          sourceQuestionId: log.questionId,
        }
      : {
          mode: 'chapter',
          chapterId: log.chapterIdSnapshot,
          sourceQuestionId: log.questionId,
        }
    : { mode: 'tag' }
})
function report(result) {
  error.value = result.ok ? null : result.error
  if (!result.ok && result.error.fieldErrors)
    document.querySelector('[aria-label="重新作答"]')?.focus()
}
function begin() {
  report(review.startSession(start.value))
}
async function submit() {
  report(await review.submitStatus())
}
watch(
  () => route.query,
  (query) => {
    const parsed = parseReviewQuery(query, workspace.db)
    if (!review.session) start.value = parsed.start
    notice.value = parsed.warnings.join('；')
    if (parsed.start.mode === 'single' && !review.session) begin()
  },
  { immediate: true },
)
</script>
<template>
  <section class="session-page">
    <h1 tabindex="-1">开始复习</h1>
    <p class="muted">当前支持参考实现对照与自评，尚未接入自动判题。</p>
    <p v-if="notice" role="status" class="session-notice">{{ notice }}</p>
    <p v-if="error || review.error" role="alert" class="session-alert">
      {{ (error || review.error).message }}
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
    <template v-else-if="!review.session">
      <EmptyState
        v-if="!workspace.db.questions.length"
        title="从第一道错题开始"
        description="保存错题后即可重新作答和安排复习。"
      >
        <RouterLink class="btn" :to="{ name: 'question-create' }"
          >新建错题</RouterLink
        >
      </EmptyState>
      <section v-else class="session-section">
        <h2>选择本轮复习</h2>
        <div class="session-tabs">
          <button
            v-for="[value, label] in [
              ['due', '到期复习'],
              ['free', '自由复习'],
            ]"
            :key="value"
            type="button"
            :aria-pressed="start.mode === value"
            @click="start = { mode: value, courseId: start.courseId }"
          >
            {{ label }}
          </button>
        </div>
        <label
          >课程<select v-model="start.courseId">
            <option :value="undefined">全部课程</option>
            <option
              v-for="course in workspace.db.courses"
              :key="course.id"
              :value="course.id"
            >
              {{ course.name }}
            </option>
          </select></label
        >
        <p v-if="start.mode === 'free'" class="muted">
          最多 20 道题，可主动复习已掌握题目。
        </p>
        <button type="button" class="btn" @click="begin">开始复习</button>
      </section>
    </template>
    <section v-else-if="finished" class="session-section">
      <h2>本轮复习结束</h2>
      <p>已完成 {{ review.progress.completed }} 道题</p>
      <p v-if="review.session.skippedIds.length" class="muted">
        已跳过 {{ review.session.skippedIds.length }} 道删除的题目
      </p>
      <div class="session-meta">
        <span v-for="(label, rating) in labels" :key="rating"
          >{{ label }}
          {{ review.results.filter((r) => r.rating === rating).length }}</span
        >
      </div>
      <ul class="session-result-list">
        <li v-for="log in review.results" :key="log.id">
          <span>{{ log.questionTitleSnapshot }}</span><span
            >{{ labels[log.rating]
            }}<template v-if="log.nextReviewDate">
              · {{ log.nextReviewDate }}</template
            ></span
          >
        </li>
      </ul>
      <div class="session-toolbar">
        <RouterLink class="btn" :to="{ name: 'practice', query: trainingQuery }"
          >继续强化训练</RouterLink
        >
        <button type="button" class="btn secondary" @click="review.exitSession">
          返回复习
        </button>
        <RouterLink :to="{ name: 'dashboard' }">返回总览</RouterLink>
      </div>
    </section>
    <section v-else class="session-section">
      <div class="session-toolbar">
        <strong
          >已完成 {{ review.progress.completed }}/{{
            review.progress.total
          }}</strong
        >
        <button
          type="button"
          class="btn secondary"
          :disabled="review.session.pending"
          @click="guard.exit"
        >
          结束本轮
        </button>
      </div>
      <progress
        :max="Math.max(review.progress.total, 1)"
        :value="review.progress.completed"
        aria-label="本轮复习进度"
      />
      <ReviewCard
        :question-snapshot="review.currentQuestion"
        :answer-code="review.session.answerCode"
        :revealed="review.session.revealed"
        :readonly="review.session.pending"
        @update:answer-code="report(review.setAnswerCode($event))"
        @request-reveal="report(review.reveal())"
        @ask-ai="assistant?.open()"
      />
      <ReviewStatusSelector
        :model-value="review.session.rating"
        :disabled="
          !review.session.revealed || !validCode(review.session.answerCode)
        "
        :pending="review.session.pending"
        @update:model-value="report(review.selectRating($event))"
        @submit="submit"
      />
      <QuestionAiAssistant
        ref="assistant"
        :question-id="review.currentQuestion.id"
      />
    </section>
    <BaseDialog
      v-if="guard.open.value"
      v-model="guard.open.value"
      title="结束当前复习？"
    >
      <p>尚未提交的代码不会保存，已提交的记录会保留。</p>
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
