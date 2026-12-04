<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import TagMultiSelect from './TagMultiSelect.vue'
import { masteryLabels, sortLabels } from '../../domain/query/notebook.js'
const props = defineProps({
  modelValue: { type: Object, required: true },
  catalog: { type: Object, required: true },
})
const emit = defineEmits(['update:modelValue', 'reset', 'createTag'])
const search = ref(props.modelValue.q)
const chapters = computed(() =>
  props.catalog.chapters.filter(
    (item) =>
      !props.modelValue.courseId || item.courseId === props.modelValue.courseId,
  ),
)
let timer
watch(
  () => props.modelValue.q,
  (q) => {
    clearTimeout(timer)
    search.value = q
  },
)
onBeforeUnmount(() => clearTimeout(timer))
function change(fields) {
  clearTimeout(timer)
  emit('update:modelValue', {
    ...props.modelValue,
    q: search.value.trim(),
    ...fields,
  })
}
function inputSearch(event) {
  search.value = [...event.target.value].slice(0, 100).join('')
  event.target.value = search.value
  clearTimeout(timer)
  timer = setTimeout(() => change({}), 250)
}
function courseChanged(id) {
  const chapter = props.catalog.chapters.find(
    (item) => item.id === props.modelValue.chapterId,
  )
  change({
    courseId: id || null,
    chapterId:
      !id || chapter?.courseId === id ? props.modelValue.chapterId : null,
  })
}
function reset() {
  clearTimeout(timer)
  search.value = ''
  emit('reset')
}
</script>

<template>
  <form class="filters" aria-label="筛选错题" @submit.prevent="change({})">
    <label class="search"
      >搜索
      <input
        type="search"
        :value="search"
        placeholder="搜索题目、笔记、标签或目录"
        @input="inputSearch"
      />
    </label>
    <label
      >课程
      <select
        :value="modelValue.courseId || ''"
        @change="courseChanged($event.target.value)"
      >
        <option value="">全部课程</option>
        <option v-for="item in catalog.courses" :key="item.id" :value="item.id">
          {{ item.name }}
        </option>
      </select>
    </label>
    <label
      >章节
      <select
        :value="modelValue.chapterId || ''"
        @change="change({ chapterId: $event.target.value || null })"
      >
        <option value="">全部章节</option>
        <option v-for="item in chapters" :key="item.id" :value="item.id">
          {{ item.name }}
        </option>
      </select>
    </label>
    <label
      >状态
      <select
        :value="modelValue.mastery || ''"
        @change="change({ mastery: $event.target.value || null })"
      >
        <option value="">全部状态</option>
        <option v-for="(label, id) in masteryLabels" :key="id" :value="id">
          {{ label }}
        </option>
      </select>
    </label>
    <label
      >排序
      <select
        :value="modelValue.sort"
        @change="change({ sort: $event.target.value })"
      >
        <option v-for="(label, id) in sortLabels" :key="id" :value="id">
          {{ label }}
        </option>
      </select>
    </label>
    <TagMultiSelect
      label="筛选标签"
      :tag-ids="modelValue.tagIds"
      :options="catalog.tags"
      @update:tag-ids="change({ tagIds: $event })"
      @create-tag="$emit('createTag')"
    />
    <button class="btn secondary" type="button" @click="reset">清除筛选</button>
  </form>
</template>

<style scoped>
.filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 135px), 1fr));
  gap: 12px;
  align-items: end;
}
.search {
  grid-column: 1 / -1;
}
label {
  display: grid;
  gap: 4px;
  margin: 0;
  min-width: 0;
  font-size: 14px;
}
input,
select {
  width: 100%;
  min-height: 40px;
}
</style>
