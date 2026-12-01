<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useNotebookStore } from '../../stores/notebook.js'
import { useWorkspaceStore } from '../../stores/workspace.js'
import BaseDialog from '../common/BaseDialog.vue'
import BaseButton from '../common/BaseButton.vue'
const props = defineProps({
  modelValue: Boolean,
  initialKind: { type: String, default: 'chapter' },
})
defineEmits(['update:modelValue'])
const notebook = useNotebookStore(),
  workspace = useWorkspaceStore()
const kind = ref('chapter'),
  name = ref(''),
  color = ref('#6156d9'),
  courseId = ref(''),
  editingId = ref(null),
  deleting = ref(null),
  error = ref(null),
  pending = ref(false),
  nameInput = ref(),
  identity = ref(null)
const labels = { course: '课程', chapter: '章节', tag: '标签' }
const items = computed(
  () =>
    workspace.db[
      { course: 'courses', chapter: 'chapters', tag: 'tags' }[kind.value]
    ],
)
watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      kind.value = props.initialKind
      reset()
    }
  },
)
function reset() {
  name.value = ''
  editingId.value = null
  deleting.value = null
  error.value = null
  identity.value = null
  courseId.value = workspace.db.courses[0]?.id ?? ''
  nextTick(() => nameInput.value?.focus())
}
function intent(payload) {
  const fingerprint = JSON.stringify(payload)
  if (identity.value?.fingerprint !== fingerprint)
    identity.value = { fingerprint, id: crypto.randomUUID() }
  return identity.value.id
}
function edit(item) {
  name.value = item.name
  editingId.value = item.id
  deleting.value = null
  error.value = null
  identity.value = null
  nextTick(() => nameInput.value?.focus())
}
async function submit() {
  if (pending.value) return
  const value = name.value.trim(),
    limit = kind.value === 'tag' ? 30 : 40
  if (!value || [...value].length > limit) {
    error.value = { message: `名称需为 1–${limit} 个字` }
    nameInput.value?.focus()
    return
  }
  if (!editingId.value && kind.value === 'chapter' && !courseId.value) {
    error.value = { message: '请先选择或新建课程' }
    return
  }
  pending.value = true
  error.value = null
  try {
    let result
    if (editingId.value) {
      const input = { kind: kind.value, id: editingId.value, name: value }
      result = await notebook.renameDirectory(
        input,
        intent({ action: 'rename', ...input }),
      )
    } else {
      const input =
        kind.value === 'course'
          ? { name: value, color: color.value }
          : kind.value === 'chapter'
            ? { name: value, courseId: courseId.value }
            : { name: value }
      const method = {
        course: 'createCourse',
        chapter: 'createChapter',
        tag: 'createTag',
      }[kind.value]
      result = await notebook[method](
        input,
        intent({ action: method, ...input }),
      )
    }
    if (result.ok) reset()
    else {
      error.value = result.error
      nextTick(() => nameInput.value?.focus())
    }
  } catch {
    error.value = { message: '操作未完成，请重试。' }
  } finally {
    pending.value = false
  }
}
async function remove() {
  if (pending.value || !deleting.value) return
  pending.value = true
  error.value = null
  try {
    const input = { kind: kind.value, id: deleting.value.id }
    const result = await notebook.deleteDirectory(
      input,
      intent({ action: 'delete', ...input }),
    )
    if (result.ok) reset()
    else error.value = result.error
  } catch {
    error.value = { message: '删除未完成，请重试。' }
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <BaseDialog
    :model-value="modelValue"
    :title="`管理${labels[kind]}`"
    :busy="pending"
    @update:model-value="$emit('update:modelValue', $event)"
    ><div class="directory-tabs" role="group" aria-label="目录类别">
      <button
        v-for="(label, key) in labels"
        :key="key"
        type="button"
        :aria-pressed="kind === key"
        :disabled="pending"
        @click="
          () => {
            kind = key
            reset()
          }
        "
      >
        {{ label }}
      </button>
    </div>
    <form @submit.prevent="submit">
      <label v-if="kind === 'chapter' && !editingId"
        >所属课程<select v-model="courseId" :disabled="pending">
          <option value="">选择课程</option>
          <option
            v-for="course in workspace.db.courses"
            :key="course.id"
            :value="course.id"
          >
            {{ course.name }}
          </option>
        </select></label
      >
      <div
        v-if="kind === 'chapter' && !workspace.db.courses.length"
        class="muted"
      >
        还没有课程。<button
          type="button"
          class="text-button"
          @click="
            () => {
              kind = 'course'
              reset()
            }
          "
        >
          先新建课程
        </button>
      </div>
      <label
        >{{ labels[kind] }}名称<input
          ref="nameInput"
          v-model="name"
          :disabled="pending"
          :maxlength="kind === 'tag' ? 60 : 80"
          required
          :aria-invalid="!!error" /></label
      ><label v-if="kind === 'course' && !editingId"
        >颜色<input v-model="color" type="color" :disabled="pending"
      /></label>
      <div class="form-actions">
        <BaseButton type="submit" :loading="pending">{{
          editingId ? '保存名称' : `新建${labels[kind]}`
        }}</BaseButton><BaseButton
          v-if="editingId"
          variant="secondary"
          :disabled="pending"
          @click="reset"
          >取消编辑</BaseButton
        >
      </div>
    </form>
    <p v-if="error" class="error-copy" role="alert">{{ error.message }}</p>
    <div v-if="deleting" class="delete-confirm">
      <p>确认删除“{{ deleting.name }}”？有内容或引用时会阻止删除。</p>
      <BaseButton variant="danger" :loading="pending" @click="remove"
        >确认删除</BaseButton
      ><BaseButton
        variant="secondary"
        :disabled="pending"
        @click="deleting = null"
        >取消</BaseButton
      >
    </div>
    <ul class="directory-items">
      <li v-for="item in items" :key="item.id">
        <span
          >{{ item.name
          }}<small v-if="kind === 'chapter'">{{
            workspace.db.courses.find((course) => course.id === item.courseId)
              ?.name
          }}</small></span
        ><button
          type="button"
          class="text-button"
          :disabled="pending"
          @click="edit(item)"
        >
          重命名</button
        ><button
          type="button"
          class="text-button danger"
          :disabled="pending"
          @click="
            () => {
              deleting = item
              error = null
              identity = null
            }
          "
        >
          删除
        </button>
      </li>
    </ul></BaseDialog
  >
</template>
<style scoped>
.directory-tabs {
  display: flex;
  gap: 8px;
  margin: 20px 0;
}
.directory-tabs button {
  border: 1px solid var(--cr-border);
  border-radius: 7px;
  padding: 7px 16px;
  background: white;
  color: var(--cr-muted);
}
.directory-tabs button[aria-pressed='true'] {
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
}
form label {
  display: grid;
  gap: 6px;
  font-size: 14px;
}
form input,
form select {
  width: 100%;
}
.form-actions {
  display: flex;
  gap: 8px;
  margin: 18px 0;
}
.directory-items {
  list-style: none;
  padding: 0;
  max-height: 260px;
  overflow: auto;
}
.directory-items li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid var(--cr-border);
}
.directory-items li > span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.directory-items small {
  display: block;
  color: var(--cr-muted);
  font-size: 12px;
}
.text-button {
  border: 0;
  background: none;
  color: var(--cr-primary);
  font-size: 14px;
}
.danger,
.error-copy {
  color: var(--cr-danger);
}
.delete-confirm {
  padding: 14px;
  background: #fff0f2;
  border-radius: 9px;
}
.delete-confirm .btn {
  margin-right: 8px;
}
</style>
