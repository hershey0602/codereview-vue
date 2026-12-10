<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import BaseButton from '../common/BaseButton.vue'
import BaseDialog from '../common/BaseDialog.vue'
import SyntaxCodeEditor from '../common/SyntaxCodeEditor.vue'
import ImageCapture from './ImageCapture.vue'
import StatementPaste from './StatementPaste.vue'
import TagMultiSelect from '../notebook/TagMultiSelect.vue'
import {
  languageLabels,
  difficultyLabels,
} from '../notebook/notebookPresentation.js'
import { parseStatement } from '../../domain/statementParser.js'
import { isScreenshotUrl } from '../../domain/commands/notebook.js'
import {
  composeExisting,
  IMAGE_OPTIONS,
  readAndCompose,
} from '../../media/imageComposer.js'

const props = defineProps({
  modelValue: { type: Object, required: true },
  catalog: { type: Object, required: true },
  errors: { type: Object, default: () => ({}) },
  saving: Boolean,
})
const emit = defineEmits([
  'update:modelValue',
  'submit',
  'cancel',
  'createChapter',
  'createTag',
])
const form = ref(null)
const parsedFields = {
  description: '题目描述',
  sampleInput: '输入样例',
  sampleOutput: '输出样例',
}
const formats = { ...parsedFields, note: '笔记（选填）' }
const parsedValues = () =>
  Object.fromEntries(
    Object.keys(parsedFields).map((key) => [key, props.modelValue[key]]),
  )
let lastParsed = { description: '', sampleInput: '', sampleOutput: '' }
const pendingParse = ref(null)
const feedback = ref('')
const imageError = ref(null)
const composing = ref(false)
const pastedFiles = (event) =>
  Array.from(event.clipboardData?.items ?? [])
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter(Boolean)
const safeImages = computed(() =>
  props.modelValue.images.filter((image) => isScreenshotUrl(image.dataUrl)),
)
const merged = computed(() =>
  isScreenshotUrl(props.modelValue.mergedImage?.dataUrl)
    ? props.modelValue.mergedImage
    : null,
)
let activeTask
onBeforeUnmount(() => activeTask?.abort())

function patch(fields) {
  emit('update:modelValue', { ...props.modelValue, ...fields, dirty: true })
}
function applyParse(result) {
  lastParsed = Object.fromEntries(
    Object.keys(parsedFields).map((key) => [key, result[key]]),
  )
  patch(lastParsed)
  feedback.value = result.recognizedSections.length
    ? `已识别${result.recognizedSections.map((key) => parsedFields[key]).join('、')}，可继续修改。`
    : result.warnings.join(' ')
  pendingParse.value = null
}
function requestParse() {
  if (!props.modelValue.rawStatement.trim() || props.saving) return
  const result = parseStatement(props.modelValue.rawStatement)
  const values = parsedValues()
  if (
    Object.keys(values).some(
      (key) => values[key] !== lastParsed[key] && values[key] !== result[key],
    )
  )
    pendingParse.value = result
  else applyParse(result)
}

function reindex(images) {
  return images.map((image, order) => ({ ...image, order }))
}
async function compose(resolve) {
  activeTask?.abort()
  const task = new AbortController()
  activeTask = task
  composing.value = true
  imageError.value = null
  try {
    const result = await resolve(task.signal)
    if (activeTask !== task || task.signal.aborted) return
    if (result.ok) patch(result.value)
    else if (result.error.code !== 'REQUEST_CANCELLED')
      imageError.value = result.error
  } catch {
    if (activeTask === task && !task.signal.aborted)
      imageError.value = { message: '处理截图失败，请重试。' }
  } finally {
    if (activeTask === task) {
      activeTask = null
      composing.value = false
    }
  }
}

async function combine(images, signal) {
  const ordered = reindex(images)
  const result = await composeExisting(ordered, signal)
  return result.ok
    ? { ok: true, value: { images: ordered, mergedImage: result.value } }
    : result
}
function addFiles(files) {
  if (props.saving || composing.value || !files.length) return
  const existing = props.modelValue.images
  if (existing.length + files.length > IMAGE_OPTIONS.maxFiles) {
    imageError.value = { message: '最多添加 8 张截图，请先移除部分图片。' }
    return
  }
  return compose(async (signal) => {
    const added = await readAndCompose(files, IMAGE_OPTIONS, signal)
    if (!added.ok || !existing.length) return added
    return combine([...existing, ...added.value.images], signal)
  })
}
function pasteImages(event) {
  if (event.defaultPrevented) return
  const files = pastedFiles(event)
  if (!files.length) return
  event.preventDefault()
  addFiles(files)
}
function moveImage({ id, toIndex }) {
  const images = [...props.modelValue.images]
  const from = images.findIndex((image) => image.id === id)
  if (
    props.saving ||
    from < 0 ||
    toIndex < 0 ||
    toIndex >= images.length ||
    from === toIndex
  )
    return
  images.splice(toIndex, 0, ...images.splice(from, 1))
  return compose((signal) => combine(images, signal))
}
function removeImage(id) {
  if (props.saving) return
  return compose((signal) =>
    combine(
      props.modelValue.images.filter((image) => image.id !== id),
      signal,
    ),
  )
}

watch(
  () => props.errors,
  async (errors) => {
    await nextTick()
    for (const field of form.value?.querySelectorAll('[data-field]') ?? []) {
      if (!errors[field.dataset.field]) continue
      const target = field.matches(
        'input, textarea, select, button, [tabindex]',
      )
        ? field
        : field.querySelector('textarea, summary, [tabindex], button')
      target?.focus()
      break
    }
  },
)
</script>

<template>
  <form
    ref="form"
    novalidate
    @paste="pasteImages"
    @submit.prevent="!composing && !saving && $emit('submit')"
  >
    <fieldset :disabled="saving" class="form-layout">
      <aside class="card classification">
        <h2>题目信息</h2>
        <label for="notebook-title">题目名称</label>
        <input
          id="notebook-title"
          data-field="title"
          required
          :value="modelValue.title"
          :aria-invalid="!!errors.title"
          :aria-describedby="errors.title ? 'error-title' : undefined"
          placeholder="给这道错题取一个容易找到的名字"
          @input="patch({ title: $event.target.value })"
        />
        <p v-if="errors.title" id="error-title" class="field-error">
          {{ errors.title }}
        </p>

        <label for="notebook-chapter">章节</label>
        <select
          id="notebook-chapter"
          data-field="chapterId"
          required
          :value="modelValue.chapterId"
          :aria-invalid="!!errors.chapterId"
          :aria-describedby="errors.chapterId ? 'error-chapter' : undefined"
          @change="patch({ chapterId: $event.target.value })"
        >
          <option value="">选择一个章节</option>
          <optgroup
            v-for="course in catalog.courses"
            :key="course.id"
            :label="course.name"
          >
            <option
              v-for="chapter in catalog.chapters.filter(
                (item) => item.courseId === course.id,
              )"
              :key="chapter.id"
              :value="chapter.id"
            >
              {{ course.name }} / {{ chapter.name }}
            </option>
          </optgroup>
        </select>
        <p v-if="errors.chapterId" id="error-chapter" class="field-error">
          {{ errors.chapterId }}
        </p>
        <button
          type="button"
          class="btn secondary create-chapter"
          @click="$emit('createChapter')"
        >
          新建章节
        </button>
        <div data-field="tagIds">
          <TagMultiSelect
            :tag-ids="modelValue.tagIds"
            :options="catalog.tags"
            :max="10"
            @update:tag-ids="patch({ tagIds: $event })"
            @create-tag="$emit('createTag')"
          />
          <p v-if="errors.tagIds" class="field-error">{{ errors.tagIds }}</p>
        </div>

        <div class="preferences">
          <label
            >语言
            <select
              data-field="language"
              :value="modelValue.language"
              @change="patch({ language: $event.target.value })"
            >
              <option
                v-for="(label, id) in languageLabels"
                :key="id"
                :value="id"
              >
                {{ label }}
              </option>
            </select>
            <span v-if="errors.language" class="field-error">{{
              errors.language
            }}</span>
          </label>
          <label
            >难度
            <select
              data-field="difficulty"
              :value="modelValue.difficulty"
              @change="patch({ difficulty: $event.target.value })"
            >
              <option
                v-for="(label, id) in difficultyLabels"
                :key="id"
                :value="id"
              >
                {{ label }}
              </option>
            </select>
            <span v-if="errors.difficulty" class="field-error">{{
              errors.difficulty
            }}</span>
          </label>
        </div>
      </aside>

      <div class="editor-main">
        <section class="card">
          <h2>题面</h2>
          <StatementPaste
            :model-value="modelValue.rawStatement"
            :error="errors.rawStatement"
            :feedback="feedback"
            @update:model-value="patch({ rawStatement: $event })"
            @request-parse="requestParse"
          />
          <div class="statement-fields">
            <div
              v-for="(label, field) in parsedFields"
              :key="field"
              :class="{ description: field === 'description' }"
            >
              <label :for="`notebook-${field}`">{{ label }}</label>
              <textarea
                :id="`notebook-${field}`"
                :data-field="field"
                :rows="field === 'description' ? 5 : 3"
                :value="modelValue[field]"
                :placeholder="
                  field === 'description'
                    ? '题目要求、输入说明、输出说明…'
                    : '识别后可手动修改'
                "
                :aria-invalid="!!errors[field]"
                :aria-describedby="errors[field] ? `error-${field}` : undefined"
                @input="patch({ [field]: $event.target.value })"
              />
              <p
                v-if="errors[field]"
                :id="`error-${field}`"
                class="field-error"
              >
                {{ errors[field] }}
              </p>
            </div>
          </div>
        </section>
        <section class="card" data-field="images">
          <h2>题目截图</h2>
          <ImageCapture
            :images="safeImages"
            :merged-image="merged"
            :busy="composing || saving"
            :error="imageError"
            @add-files="addFiles"
            @move="moveImage"
            @remove="removeImage"
          />
          <p v-if="errors.images" class="field-error">{{ errors.images }}</p>
        </section>
        <section class="card">
          <h2>复盘</h2>
          <div class="code-grid">
            <div
              v-for="(label, field) in {
                wrongCode: '错误代码（选填）',
                referenceCode: '参考代码（选填）',
              }"
              :key="field"
              :data-field="field"
            >
              <SyntaxCodeEditor
                :model-value="modelValue[field]"
                :language="modelValue.language"
                :label="label"
                placeholder="粘贴代码，不会执行"
                @update:model-value="patch({ [field]: $event })"
              />
              <p v-if="errors[field]" class="field-error">
                {{ errors[field] }}
              </p>
            </div>
          </div>
          <label for="notebook-note">{{ formats.note }}</label>
          <textarea
            id="notebook-note"
            data-field="note"
            rows="4"
            :value="modelValue.note"
            :aria-invalid="!!errors.note"
            :aria-describedby="errors.note ? 'error-note' : undefined"
            placeholder="记录思路、易错点或想提醒自己的内容…"
            @input="patch({ note: $event.target.value })"
          />
          <p v-if="errors.note" id="error-note" class="field-error">
            {{ errors.note }}
          </p>
        </section>
      </div>
    </fieldset>
    <div class="save-bar">
      <span v-if="composing" role="status">正在拼接截图，请稍候。</span>
      <BaseButton
        variant="secondary"
        :disabled="saving"
        @click="$emit('cancel')"
        >取消</BaseButton
      >
      <BaseButton type="submit" :loading="saving" :disabled="composing"
        >保存错题</BaseButton
      >
    </div>
  </form>
  <BaseDialog
    :model-value="!!pendingParse"
    title="将覆盖当前解析字段"
    @cancel="pendingParse = null"
  >
    <p>已经填写过题目描述或样例。重新识别会替换这些字段，原始题面仍会保留。</p>
    <div class="row">
      <BaseButton variant="secondary" @click="pendingParse = null"
        >保留手动内容</BaseButton
      >
      <BaseButton @click="applyParse(pendingParse)">覆盖并应用</BaseButton>
    </div>
  </BaseDialog>
</template>

<style scoped>
.form-layout {
  border: 0;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(210px, 260px);
  gap: 20px;
  align-items: start;
}
.classification {
  grid-area: 1 / 2;
}
.editor-main {
  grid-area: 1 / 1;
  min-width: 0;
}
.card {
  min-width: 0;
}
h2 {
  margin-bottom: 12px;
}
label {
  display: block;
  margin: 12px 0 4px;
}
input,
select,
textarea {
  width: 100%;
}
textarea {
  resize: vertical;
  display: block;
}
.create-chapter {
  margin: 8px 0 14px;
}
.preferences,
.statement-fields,
.code-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.description {
  grid-column: 1 / -1;
}
.code-grid > div {
  min-width: 0;
}
.field-error {
  color: var(--cr-danger);
  font-size: 14px;
  margin: 4px 0;
}
.save-bar {
  position: sticky;
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
  padding: 12px;
  background: var(--cr-surface);
  border: 1px solid var(--cr-border);
  border-radius: var(--cr-radius-control);
}
.save-bar span {
  flex: 1 1 130px;
  font-size: 14px;
}
@media (max-width: 1000px) {
  .form-layout,
  .code-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .classification,
  .editor-main {
    grid-area: auto;
  }
  .code-grid {
    gap: 12px;
  }
}
@media (max-width: 520px) {
  .statement-fields {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .classification,
  .editor-main > .card {
    margin: 12px 0;
  }
  .save-bar {
    position: static;
  }
}
</style>
