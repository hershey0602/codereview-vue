<script setup>
import { computed, ref, watch } from 'vue'
import BaseButton from '../common/BaseButton.vue'
import BaseDialog from '../common/BaseDialog.vue'
import { useNotebookStore } from '../../stores/notebook.js'
import { createCommandIntent } from './notebookPresentation.js'

const props = defineProps({
  kind: { type: String, default: '' },
  catalog: { type: Object, required: true },
  preferredCourse: { type: String, default: '' },
})
const emit = defineEmits(['cancel', 'created'])
const store = useNotebookStore()
const name = ref('')
const courseId = ref('')
const addingCourse = ref(false)
const saving = ref(false)
const error = ref('')
const label = computed(() =>
  addingCourse.value ? '课程' : props.kind === 'tag' ? '标签' : '章节',
)
let intent = createCommandIntent()
watch(
  () => props.kind,
  () => {
    name.value = ''
    error.value = ''
    addingCourse.value = false
    courseId.value = props.preferredCourse || props.catalog.courses[0]?.id || ''
    intent = createCommandIntent()
  },
)
function switchCourse() {
  addingCourse.value = !addingCourse.value
  name.value = ''
  error.value = ''
}
async function submit() {
  if (saving.value) return
  const kind = addingCourse.value ? 'course' : props.kind
  const payload = { name: name.value.trim() }
  const max = kind === 'tag' ? 30 : 40
  if (!payload.name || [...payload.name].length > max) {
    error.value = `名称需为 1–${max} 字。`
    return
  }
  if (kind === 'chapter' && !courseId.value) {
    error.value = '请先选择或新建课程。'
    return
  }
  if (kind === 'course') payload.color = '#6156D9'
  if (kind === 'chapter') payload.courseId = courseId.value
  saving.value = true
  error.value = ''
  try {
    const method = {
      course: 'createCourse',
      chapter: 'createChapter',
      tag: 'createTag',
    }[kind]
    const result = await store[method](payload, intent({ kind, ...payload }))
    if (!result.ok) error.value = result.error.message
    else if (kind === 'course') {
      courseId.value = result.value.data.id
      switchCourse()
    } else emit('created', kind, result.value.data)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BaseDialog
    :model-value="!!kind"
    :busy="saving"
    :title="`新建${label}`"
    @cancel="$emit('cancel')"
  >
    <form novalidate @submit.prevent="submit">
      <template v-if="kind === 'chapter' && !addingCourse">
        <label
          >所属课程
          <select v-model="courseId" :disabled="saving" required>
            <option value="">选择课程</option>
            <option
              v-for="course in catalog.courses"
              :key="course.id"
              :value="course.id"
            >
              {{ course.name }}
            </option>
          </select>
        </label>
        <BaseButton variant="secondary" :disabled="saving" @click="switchCourse"
          >新建课程</BaseButton
        >
      </template>
      <label
        >{{ label }}名称<input
          v-model="name"
          required
          :disabled="saving"
          :aria-invalid="!!error"
      /></label>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="row">
        <BaseButton
          variant="secondary"
          :disabled="saving"
          @click="addingCourse ? switchCourse() : $emit('cancel')"
          >取消</BaseButton
        >
        <BaseButton :loading="saving" type="submit">创建{{ label }}</BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>

<style scoped>
label {
  display: grid;
  gap: 4px;
}
p {
  color: var(--cr-danger);
}
</style>
