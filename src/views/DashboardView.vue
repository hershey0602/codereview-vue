<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useClock } from '../composables/useClock.js'
import { useDashboardData } from '../composables/useDashboardData.js'
import DashboardHero from '../components/dashboard/DashboardHero.vue'
import KnowledgeMap from '../components/dashboard/KnowledgeMap.vue'
import DirectoryManager from '../components/dashboard/DirectoryManager.vue'
import DashboardQuestionList from '../components/dashboard/DashboardQuestionList.vue'
import ActivityChart from '../components/dashboard/ActivityChart.vue'
import MetricCard from '../components/common/MetricCard.vue'
import EmptyState from '../components/common/EmptyState.vue'
const route = useRoute(),
  router = useRouter(),
  { today } = useClock()
const { workspace, metrics, queue, chapters, counts, recent } =
  useDashboardData(today)
const searchText = (value) =>
  typeof value === 'string' ? [...value].slice(0, 100).join('') : ''
const query = ref(searchText(route.query.q)),
  directoryOpen = ref(false),
  directoryKind = ref('chapter')
watch(
  () => route.query.q,
  (value) => {
    query.value = searchText(value)
  },
)
function updateQuery(value) {
  query.value = searchText(value)
  router.replace({
    name: 'dashboard',
    query: query.value ? { q: query.value } : {},
  })
}
const searchResults = computed(() => {
  const value = query.value.trim().toLowerCase()
  return {
    chapters: chapters.value.filter((ch) =>
      [ch.name, ch.courseName].some((text) =>
        text.toLowerCase().includes(value),
      ),
    ),
    tags: workspace.db.tags.filter((tag) =>
      tag.name.toLowerCase().includes(value),
    ),
    questions: workspace.db.questions.filter((question) =>
      question.title.toLowerCase().includes(value),
    ),
  }
})
const rate = computed(() =>
  metrics.value.value?.practiceUnderstoodRate == null
    ? '—'
    : `${(metrics.value.value.practiceUnderstoodRate * 100).toFixed(1)}%`,
)
function openDirectory(kind) {
  directoryKind.value = kind
  directoryOpen.value = true
}
function openQuestion(id) {
  router.push({ name: 'question-detail', params: { questionId: id } })
}
</script>
<template>
  <div class="dashboard-view">
    <DashboardHero /><KnowledgeMap
      :chapters="chapters"
      :tags="workspace.db.tags"
      :counts="counts"
      :query="query"
      :search-results="searchResults"
      @update:query="updateQuery"
      @select-chapter="
        (id) => router.push({ name: 'notebook', query: { chapterId: id } })
      "
      @select-tag="
        (id) => router.push({ name: 'notebook', query: { tagIds: id } })
      "
      @create-chapter="openDirectory('chapter')"
      @create-tag="openDirectory('tag')"
      @open-question="openQuestion"
    /><EmptyState
      v-if="!workspace.db.questions.length"
      title="从第一道错题开始"
      description="记录一道错题，开始建立自己的知识地图。"
      ><RouterLink class="btn" :to="{ name: 'question-create' }"
        >新建错题</RouterLink
      ></EmptyState
    >
    <div class="dashboard-metrics">
      <MetricCard
        label="当前错题数"
        :value="metrics.value?.questionTotal ?? '—'"
        hint="按课程和章节持续整理"
        icon="book"
        @activate="router.push({ name: 'notebook' })"
      /><MetricCard
        label="今日到期"
        :value="metrics.value?.dueToday ?? '—'"
        hint="不包含已逾期题目"
        icon="clock"
        @activate="router.push({ name: 'review', query: { mode: 'due' } })"
      /><MetricCard
        label="已逾期"
        :value="metrics.value?.overdue ?? '—'"
        hint="优先完成，让计划回到正轨"
        icon="clock"
        @activate="router.push({ name: 'review', query: { mode: 'due' } })"
      /><MetricCard
        label="训练自评掌握比例"
        :value="rate"
        hint="理解次数 / 训练自评次数"
        icon="chart"
      />
    </div>
    <p v-if="metrics.error" class="service-feedback" role="status">
      {{ metrics.error }}
    </p>
    <div class="dashboard-columns">
      <div class="dashboard-stack">
        <section class="dashboard-panel">
          <header class="panel-head">
            <div>
              <h2>
                今日待复习
                <span v-if="!queue.error" class="count-pill">{{
                  queue.value.length
                }}</span>
              </h2>
              <p>逾期优先，逐步巩固</p>
            </div>
            <RouterLink :to="{ name: 'review', query: { mode: 'due' } }"
              >查看全部</RouterLink
            >
          </header>
          <EmptyState
            v-if="queue.error"
            title="复习队列暂不可用"
            description="请稍后重试。"
          /><DashboardQuestionList
            v-else-if="queue.value.length"
            :questions="queue.value.slice(0, 4)"
            :catalog="workspace.db"
            :today="today ?? ''"
          /><EmptyState
            v-else
            title="今日没有到期任务"
            description="也可以主动回顾已经记录的题目。"
            ><RouterLink
              class="btn secondary"
              :to="{ name: 'review', query: { mode: 'free' } }"
              >自由复习</RouterLink
            ></EmptyState
          >
          <footer class="panel-footer">
            不需要一次全部掌握，坚持复盘就很好。
          </footer>
        </section>
        <section class="dashboard-panel">
          <ActivityChart
            :days="metrics.value?.dailyReview ?? []"
            :loading="!!metrics.error"
          />
        </section>
      </div>
      <div class="dashboard-stack">
        <section class="dashboard-panel weak-panel">
          <h2>建议强化标签</h2>
          <p class="muted small">近 5 次训练自评 · 至少 3 次</p>
          <template v-if="metrics.value?.weakTags.length"
            ><div
              v-for="(item, index) in metrics.value.weakTags.slice(0, 3)"
              :key="item.tagId"
              class="weak-row"
            >
              <span class="weak-rank">{{ index + 1 }}</span>
              <div class="weak-info">
                <strong>{{
                  workspace.db.tags.find((tag) => tag.id === item.tagId)
                    ?.name ?? '历史标签'
                }}</strong><small
                  >理解 {{ item.understoodCount }} /
                  {{ item.sampleCount }}</small
                ><progress
                  :value="item.understoodCount"
                  :max="item.sampleCount"
                  :aria-label="`理解 ${item.understoodCount} / ${item.sampleCount}`"
                />
              </div>
              <RouterLink
                :to="{
                  name: 'practice',
                  query: { mode: 'tag', tagId: item.tagId },
                }"
                >训练</RouterLink
              >
            </div></template
          >
          <p v-else class="muted small">
            {{
              metrics.error
                ? '统计暂不可用'
                : '同标签完成至少 3 次训练自评后显示建议。'
            }}
          </p>
        </section>
        <section class="dashboard-panel">
          <header class="panel-head">
            <h2>最近记录</h2>
            <RouterLink :to="{ name: 'notebook' }">全部错题</RouterLink>
          </header>
          <DashboardQuestionList
            :questions="recent"
            :catalog="workspace.db"
            :today="today ?? ''"
          /><EmptyState
            v-if="!recent.length"
            title="还没有记录"
            description="从一道错题开始。"
          />
        </section>
        <aside class="learning-quote">
          <h3>理解比记住答案更重要</h3>
          <p>复盘一次出错的原因，找到能迁移到下一道题的知识。</p>
        </aside>
      </div>
    </div>
    <DirectoryManager v-model="directoryOpen" :initial-kind="directoryKind" />
  </div>
</template>
<style scoped>
.dashboard-view {
  display: grid;
  gap: 24px;
}
.dashboard-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}
.dashboard-columns {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(270px, 1fr);
  gap: 24px;
}
.dashboard-stack {
  display: grid;
  align-content: start;
  gap: 24px;
  min-width: 0;
}
.dashboard-panel {
  min-width: 0;
  overflow: hidden;
  background: var(--cr-surface);
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-card);
  box-shadow: var(--cr-shadow-card);
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 22px 24px;
}
.panel-head p {
  font-size: 12px;
  color: var(--cr-muted);
  margin: 4px 0 0;
}
.panel-head > a {
  font-size: 14px;
  flex-shrink: 0;
}
.panel-footer {
  text-align: center;
  padding: 14px 18px;
  font-size: 12px;
  color: var(--cr-muted);
  border-top: 1px solid var(--cr-border);
}
.count-pill {
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
  border-radius: 5px;
  padding: 2px 7px;
  font-size: 12px;
}
.weak-panel {
  padding: 24px;
}
.small {
  font-size: 14px;
}
.weak-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 18px;
}
.weak-rank {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  font-size: 12px;
  border-radius: 7px;
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
}
.weak-info {
  flex: 1;
  min-width: 0;
}
.weak-info strong {
  display: block;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.weak-info small {
  font-size: 12px;
  color: var(--cr-muted);
}
.weak-info progress {
  display: block;
  width: 100%;
  height: 6px;
  accent-color: #9c88d5;
  margin-top: 5px;
}
.weak-row > a {
  font-size: 14px;
}
.learning-quote {
  padding: 24px;
  background: linear-gradient(120deg, #efecfa, #f8f5ff);
  border: 1px solid #e7dff5;
  border-radius: var(--cr-radius-card);
}
.learning-quote h3 {
  font-size: 15px;
  color: #75658d;
}
.learning-quote p {
  font-size: 14px;
  color: #81758f;
  margin-bottom: 0;
}
.service-feedback {
  margin: 0;
  font-size: 14px;
  color: var(--cr-muted);
}
@media (max-width: 1199px) {
  .dashboard-columns {
    grid-template-columns: 1fr;
  }
  .dashboard-metrics {
    gap: 12px;
  }
}
@media (max-width: 767px) {
  .dashboard-view,
  .dashboard-stack {
    gap: 16px;
  }
  .dashboard-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 11px;
  }
  .panel-head {
    padding: 20px 17px;
  }
}
</style>
