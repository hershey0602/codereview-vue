<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ActivityChart from '../components/analytics/ActivityChart.vue'
import ActivityHeatmap from '../components/analytics/ActivityHeatmap.vue'
import AnalysisFilters from '../components/analytics/AnalysisFilters.vue'
import DistributionChart from '../components/analytics/DistributionChart.vue'
import TagPracticeTable from '../components/analytics/TagPracticeTable.vue'
import EmptyState from '../components/common/EmptyState.vue'
import MetricCard from '../components/common/MetricCard.vue'
import {
  MASTERY,
  MASTERY_LABELS,
  PRACTICE_RATING_LABELS,
  PRACTICE_RATINGS,
} from '../domain/constants.js'
import { dayFromStamp } from '../domain/dates.js'
import { parseAnalysisQuery } from '../domain/query/analysis.js'
import { calculateMetrics } from '../domain/statistics.js'
import { useClock } from '../composables/useClock.js'
import { useWorkspaceStore } from '../stores/workspace.js'

const workspace = useWorkspaceStore()
const route = useRoute()
const router = useRouter()
const { today } = useClock()
const initial = parseAnalysisQuery(route.query, workspace.db)
const filter = ref(initial.filter)
const warnings = ref(initial.warnings)
const selectedDay = ref(null)

watch(
  () => route.query,
  (query) => {
    const parsed = parseAnalysisQuery(query, workspace.db)
    warnings.value = parsed.warnings
    if (
      parsed.filter.range !== filter.value.range ||
      parsed.filter.courseId !== filter.value.courseId
    )
      filter.value = parsed.filter
  },
  { deep: true },
)
watch(
  filter,
  (value) => {
    const query = { range: value.range }
    if (value.courseId) query.courseId = value.courseId
    if (JSON.stringify(route.query) !== JSON.stringify(query))
      router.replace({ name: 'analytics', query })
  },
  { deep: true },
)

const metricsState = computed(() => {
  if (!workspace.ready || !today.value || workspace.initializationError)
    return { value: null, error: null }
  try {
    return {
      value: calculateMetrics(workspace.db, filter.value, today.value),
      error: null,
    }
  } catch {
    return { value: null, error: '统计暂不可用，请稍后重试。' }
  }
})
const metrics = computed(() => metricsState.value.value)
const metricsError = computed(() => metricsState.value.error)
const empty = computed(
  () =>
    metrics.value &&
    metrics.value.questionTotal === 0 &&
    metrics.value.reviewCount === 0 &&
    metrics.value.practiceCount === 0 &&
    workspace.db.questions.length === 0 &&
    workspace.db.reviewLogs.length === 0 &&
    workspace.db.practiceLogs.length === 0,
)
const noMatch = computed(
  () =>
    metrics.value &&
    metrics.value.questionTotal === 0 &&
    metrics.value.reviewCount === 0 &&
    metrics.value.practiceCount === 0 &&
    !empty.value,
)
const rateText = computed(() =>
  metrics.value?.practiceUnderstoodRate === null ||
  metrics.value?.practiceUnderstoodRate === undefined
    ? '—'
    : `${(metrics.value.practiceUnderstoodRate * 100).toFixed(1)}%`,
)
const tagName = (id) =>
  workspace.db.tags.find((tag) => tag.id === id)?.name ?? id
const masteryItems = computed(() =>
  MASTERY.map((key, index) => ({
    key,
    label: MASTERY_LABELS[key],
    count: metrics.value?.masteryDistribution[key] ?? 0,
    color: ['var(--cr-warning)', 'var(--cr-primary)', 'var(--cr-success)'][
      index
    ],
  })),
)
const tagItems = computed(() =>
  (metrics.value?.tagDistribution ?? []).map((item) => ({
    key: item.tagId,
    label: tagName(item.tagId),
    count: item.count,
  })),
)
const ratingItems = computed(() =>
  PRACTICE_RATINGS.map((key) => ({
    key,
    label: PRACTICE_RATING_LABELS[key],
    count: metrics.value?.practiceRatingDistribution[key] ?? 0,
  })),
)
const weakItems = computed(() =>
  (metrics.value?.weakTags ?? []).map((item) => ({
    ...item,
    tagName: tagName(item.tagId),
  })),
)
const dayDetail = computed(() => {
  const day = selectedDay.value
  if (!day || !metrics.value) return null
  const courseId = filter.value.courseId
  const chapterCourse = new Map(
    workspace.db.chapters.map((chapter) => [chapter.id, chapter.courseId]),
  )
  const courseIds = new Set(
    workspace.db.questions
      .filter(
        (question) =>
          !courseId || chapterCourse.get(question.chapterId) === courseId,
      )
      .map((question) => question.id),
  )
  return {
    day,
    reviews: workspace.db.reviewLogs
      .filter(
        (log) =>
          dayFromStamp(log.reviewedAt) === day &&
          (!courseId || log.courseIdSnapshot === courseId),
      )
      .map((log) => ({
        id: log.id,
        title: log.questionTitleSnapshot,
        detail:
          log.rating === 'mastered'
            ? '已掌握'
            : log.rating === 'forgot'
              ? '没掌握'
              : '不熟练',
      })),
    practices: workspace.db.practiceLogs
      .filter(
        (log) =>
          dayFromStamp(log.answeredAt) === day &&
          (!courseId || log.courseIdSnapshot === courseId),
      )
      .map((log) => ({
        id: log.id,
        title: log.exerciseSnapshot?.title ?? log.exerciseId,
        detail: PRACTICE_RATING_LABELS[log.selfRating],
      })),
    due: workspace.db.questions
      .filter(
        (question) =>
          question.nextReviewDate === day &&
          question.mastery !== 'mastered' &&
          courseIds.has(question.id),
      )
      .map((question) => ({ id: question.id, title: question.title })),
  }
})
function selectDay(day) {
  selectedDay.value = selectedDay.value === day ? null : day
}
function openMastery(key) {
  router.push({ name: 'notebook', query: { mastery: key } })
}
function openTag(id) {
  router.push({ name: 'notebook', query: { tagIds: id } })
}
function practiceTag(id) {
  router.push({ name: 'practice', query: { mode: 'tag', tagId: id } })
}
function openQuestion(id) {
  router.push({ name: 'question-detail', params: { questionId: id } })
}
function openDue() {
  router.push({ name: 'review', query: { mode: 'due' } })
}
</script>
<template>
  <section class="analytics-view">
    <h1 tabindex="-1">学习分析</h1>
    <p class="lead">复习与训练自评分别记录，不把自评当作程序正确率。</p>
    <div v-if="!workspace.ready" class="card loading" role="status">
      正在载入学习记录…
    </div>
    <template v-else>
      <div v-if="warnings.length" class="warnings" role="alert">
        <p v-for="warning in warnings" :key="warning">{{ warning }}</p>
      </div>
      <p v-if="metricsError" class="error" role="alert">{{ metricsError }}</p>
      <template v-if="metrics">
        <AnalysisFilters v-model="filter" :courses="workspace.db.courses" />
        <EmptyState
          v-if="empty"
          title="从第一道错题开始"
          description="还没有错题、复习或训练记录，当前图表暂无数据。"
        >
          <RouterLink class="link" :to="{ name: 'question-create' }"
            >新建错题</RouterLink
          >
        </EmptyState>
        <EmptyState
          v-else-if="noMatch"
          title="没有符合条件的记录"
          description="当前课程下没有错题，可清除筛选查看其他课程。"
        >
          <button
            type="button"
            class="link"
            @click="filter = { courseId: null, range: filter.range }"
          >
            清除课程筛选
          </button>
        </EmptyState>
        <template v-else>
          <div class="metrics">
            <MetricCard
              label="当前错题"
              :value="metrics.questionTotal"
              hint="当前存量"
              icon="book"
            />
            <MetricCard
              label="今日到期"
              :value="metrics.dueToday"
              hint="非已掌握且日期为今天"
              icon="clock"
              @activate="openDue"
            />
            <MetricCard
              label="已逾期"
              :value="metrics.overdue"
              hint="非已掌握且日期早于今天"
              icon="clock"
              @activate="openDue"
            />
            <MetricCard
              label="期间复习"
              :value="metrics.reviewCount"
              hint="已提交状态次数"
            />
            <MetricCard
              label="期间训练"
              :value="metrics.practiceCount"
              hint="唯一训练尝试"
            />
            <MetricCard
              label="训练自评掌握比例"
              :value="rateText"
              hint="理解次数 / 有效训练自评数"
              icon="chart"
            />
          </div>
          <div class="grid">
            <ActivityChart
              :days="metrics.dailyReview.map((item) => item.day)"
              :review-counts="metrics.dailyReview.map((item) => item.count)"
              :practice-counts="metrics.dailyPractice.map((item) => item.count)"
              @select-day="selectDay"
            />
            <DistributionChart
              title="错题掌握状态"
              :items="masteryItems"
              @select="openMastery"
            />
            <DistributionChart
              title="标签题目分布"
              :items="tagItems"
              @select="openTag"
            />
            <DistributionChart title="训练自评分布" :items="ratingItems" />
            <TagPracticeTable
              :items="weakItems"
              @open="openTag"
              @practice="practiceTag"
            />
            <ActivityHeatmap
              :activity="metrics.activity"
              @select-day="selectDay"
            />
          </div>
          <section v-if="dayDetail" class="day-detail card" aria-live="polite">
            <div class="day-head">
              <h2>{{ dayDetail.day }} 的记录</h2>
              <button type="button" class="link" @click="selectedDay = null">
                关闭明细
              </button>
            </div>
            <div class="day-columns">
              <div>
                <h3>当日复习提交</h3>
                <p v-if="!dayDetail.reviews.length" class="muted">
                  无复习提交。
                </p>
                <ul v-else>
                  <li v-for="log in dayDetail.reviews" :key="log.id">
                    {{ log.title }} · {{ log.detail }}
                  </li>
                </ul>
              </div>
              <div>
                <h3>当日训练提交</h3>
                <p v-if="!dayDetail.practices.length" class="muted">
                  无训练提交。
                </p>
                <ul v-else>
                  <li v-for="log in dayDetail.practices" :key="log.id">
                    {{ log.title }} · {{ log.detail }}
                  </li>
                </ul>
              </div>
              <div>
                <h3>当前到期计划</h3>
                <p v-if="!dayDetail.due.length" class="muted">
                  无当前到期题目。
                </p>
                <ul v-else>
                  <li v-for="question in dayDetail.due" :key="question.id">
                    <button
                      type="button"
                      class="link"
                      @click="openQuestion(question.id)"
                    >
                      {{ question.title }}
                    </button>
                  </li>
                </ul>
              </div>
            </div>
            <p class="note">
              历史提交使用当时快照；当前到期计划按现有题目计算，两者分开显示。
            </p>
          </section>
        </template>
      </template>
    </template>
  </section>
</template>
<style scoped>
.analytics-view {
  min-width: 0;
}
.lead {
  color: var(--cr-muted);
  font-size: 14px;
}
.card {
  padding: 22px;
  background: var(--cr-surface);
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-card);
}
.loading {
  color: var(--cr-muted);
}
.warnings,
.error {
  padding: 12px 16px;
  border-radius: var(--cr-radius-control);
  background: #fff5e6;
  color: var(--cr-warning);
  font-size: 14px;
}
.error {
  background: #fff0f3;
  color: var(--cr-danger);
}
.warnings p {
  margin: 0;
}
.metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
  margin-bottom: 22px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}
.day-detail {
  margin-top: 22px;
}
.day-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}
.day-columns {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 14px;
}
.day-columns h3 {
  font-size: 14px;
  margin-bottom: 8px;
}
.day-columns ul {
  padding-left: 18px;
  margin: 0;
  font-size: 13px;
  overflow-wrap: anywhere;
}
.note {
  margin-top: 14px;
  font-size: 12px;
  color: var(--cr-muted);
}
.link {
  border: 0;
  padding: 0;
  background: none;
  color: var(--cr-primary);
  font-size: 14px;
}
@media (max-width: 1199px) {
  .metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 767px) {
  .metrics,
  .grid,
  .day-columns {
    grid-template-columns: minmax(0, 1fr);
  }
  .grid {
    gap: 16px;
  }
}
</style>
