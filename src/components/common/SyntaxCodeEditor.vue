<script setup>
import { computed, nextTick, ref, useId } from 'vue'
import { highlightCode } from '../../domain/syntaxHighlighter.js'
const props = defineProps({
  modelValue: { type: String, default: '' },
  language: { type: String, default: 'javascript' },
  readonly: Boolean,
  maxLength: { type: Number, default: 20000 },
  label: { type: String, default: '' },
  placeholder: { type: String, default: '输入或粘贴代码…' },
})
const emit = defineEmits(['update:modelValue', 'blur'])
const id = useId(),
  input = ref(),
  paint = ref(),
  composing = ref(false),
  limitError = ref('')
const highlighted = computed(
  () => highlightCode(props.modelValue, props.language) + '\n',
)
const count = (text) => [...text].length
const sourceLength = computed(() => count(props.modelValue))
let beforeEdit = null
function rememberEdit(element) {
  beforeEdit = {
    value: element.value,
    start: element.selectionStart,
    end: element.selectionEnd,
    direction: element.selectionDirection,
    scrollTop: element.scrollTop,
    scrollLeft: element.scrollLeft,
  }
}
function beforeInput(event) {
  if (props.readonly || composing.value || event.isComposing) return
  rememberEdit(event.target)
  const text = ['insertLineBreak', 'insertParagraph'].includes(event.inputType)
    ? '\n'
    : event.inputType?.startsWith('insert')
      ? event.data
      : null
  if (
    event.cancelable &&
    text != null &&
    count(
      beforeEdit.value.slice(0, beforeEdit.start) +
        text +
        beforeEdit.value.slice(beforeEdit.end),
    ) > props.maxLength
  ) {
    event.preventDefault()
    limitError.value = `最多 ${props.maxLength} 字符，请缩短后再输入。`
  }
}
function startComposition(event) {
  rememberEdit(event.target)
  composing.value = true
}
function endComposition(event) {
  composing.value = false
  update(event)
}
function syncScroll() {
  if (paint.value && input.value) {
    paint.value.scrollTop = input.value.scrollTop
    paint.value.scrollLeft = input.value.scrollLeft
  }
}
function update(event) {
  if (composing.value) return
  const text = event.target.value
  if (count(text) > props.maxLength) {
    limitError.value = `最多 ${props.maxLength} 字符，请缩短后再输入。`
    const element = event.target
    const saved =
      beforeEdit?.value === props.modelValue
        ? beforeEdit
        : {
            start: Math.max(
              0,
              element.selectionStart - (text.length - props.modelValue.length),
            ),
            end: Math.max(
              0,
              element.selectionStart - (text.length - props.modelValue.length),
            ),
            direction: 'none',
            scrollTop: element.scrollTop,
            scrollLeft: element.scrollLeft,
          }
    element.value = props.modelValue
    element.setSelectionRange(saved.start, saved.end, saved.direction)
    element.scrollTop = saved.scrollTop
    element.scrollLeft = saved.scrollLeft
    syncScroll()
    return
  }
  if (text === props.modelValue) return
  limitError.value = ''
  emit('update:modelValue', text)
  nextTick(syncScroll)
}
function paste(event) {
  if (props.readonly) return
  const element = event.target
  const text = event.clipboardData?.getData('text/plain') ?? ''
  if (
    count(
      element.value.slice(0, element.selectionStart) +
        text +
        element.value.slice(element.selectionEnd),
    ) > props.maxLength
  ) {
    event.preventDefault()
    limitError.value = `最多 ${props.maxLength} 字符，本次粘贴未插入，请缩短后重试。`
  }
}
function tab(event) {
  if (
    event.key !== 'Tab' ||
    event.shiftKey ||
    props.readonly ||
    composing.value
  )
    return
  event.preventDefault()
  const element = input.value,
    start = element.selectionStart,
    end = element.selectionEnd
  if (
    count(
      props.modelValue.slice(0, start) + '  ' + props.modelValue.slice(end),
    ) > props.maxLength
  ) {
    limitError.value = `最多 ${props.maxLength} 字符`
    return
  }
  element.focus()
  // Native insertion preserves undo history; user code is never evaluated.
  if (!document.execCommand?.('insertText', false, '  ')) {
    element.setRangeText('  ', start, end, 'end')
    update({ target: element })
  }
}
</script>
<template>
  <section class="syntax-editor">
    <div class="syntax-toolbar">
      <label :for="id">{{ label }}</label><span>{{ language }}</span>
    </div>
    <div class="syntax-surface">
      <!-- Only highlightCode's escaped, controlled spans enter this paint layer. -->
      <!-- eslint-disable vue/no-v-html -->
      <pre
        ref="paint"
        aria-hidden="true"
        class="syntax-paint"
        v-html="highlighted"
      />
      <textarea
        :id="id"
        ref="input"
        :value="modelValue"
        :readonly="readonly"
        :aria-label="label || undefined"
        :placeholder="placeholder"
        :aria-describedby="`${id}-help`"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        wrap="off"
        @input="update"
        @beforeinput="beforeInput"
        @paste="paste"
        @scroll="syncScroll"
        @keydown="tab"
        @blur="$emit('blur')"
        @compositionstart="startComposition"
        @compositionend="endComposition"
      />
    </div>
    <div :id="`${id}-help`" class="syntax-footer">
      <span
        >{{ readonly ? '只读代码' : 'Tab 两空格 · Shift+Tab 离开编辑区' }} ·
        不执行代码</span
      ><span>{{ sourceLength }} / {{ maxLength }}</span>
    </div>
    <p v-if="limitError" role="alert">{{ limitError }}</p>
  </section>
</template>
<style scoped>
.syntax-editor {
  min-width: 0;
  border: 1px solid #2a3040;
  border-radius: 12px;
  overflow: hidden;
  background: var(--cr-code-bg);
  color: var(--cr-code-text);
}
.syntax-toolbar,
.syntax-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  background: var(--cr-code-toolbar);
  padding: 10px 14px;
  font-size: 13px;
}
.syntax-toolbar label {
  margin: 0;
}
.syntax-footer {
  font-size: 12px;
  color: #a4afc2;
}
.syntax-surface {
  position: relative;
  height: 300px;
  min-width: 0;
}
.syntax-surface pre,
.syntax-surface textarea {
  margin: 0 !important;
  padding: 17px 16px !important;
  width: 100%;
  height: 100%;
  border: 0 !important;
  border-radius: 0;
  font: 13px/1.85 var(--cr-font-code) !important;
  letter-spacing: 0;
  tab-size: 2;
  white-space: pre;
  overflow-wrap: normal;
  word-break: normal;
  text-align: left;
  box-sizing: border-box;
}
.syntax-paint {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  background: var(--cr-code-bg);
  color: var(--cr-code-text);
}
.syntax-surface textarea {
  position: relative;
  z-index: 1;
  background: transparent;
  color: transparent;
  caret-color: #f5e5b7;
  resize: none;
  overflow: auto;
  outline: 0;
  box-shadow: none;
}
.syntax-surface textarea::placeholder {
  color: #8491a8;
}
.syntax-surface textarea::selection {
  background: #7984ba66;
}
.syntax-editor:focus-within {
  outline: 2px solid var(--cr-primary);
  outline-offset: 2px;
}
.syntax-editor :deep(.syn-keyword) {
  color: var(--cr-code-keyword);
}
.syntax-editor :deep(.syn-string) {
  color: var(--cr-code-string);
}
.syntax-editor :deep(.syn-comment) {
  color: var(--cr-code-comment);
}
.syntax-editor :deep(.syn-number) {
  color: var(--cr-code-number);
}
.syntax-editor :deep(.syn-function) {
  color: var(--cr-code-function);
}
.syntax-editor :deep(.syn-builtin) {
  color: var(--cr-code-builtin);
}
.syntax-editor :deep(.syn-literal) {
  color: var(--cr-code-literal);
}
.syntax-editor :deep(.syn-operator) {
  color: var(--cr-code-operator);
}
.syntax-editor > p {
  padding: 8px 14px;
}
@media (max-width: 767px) {
  .syntax-surface {
    height: 270px;
  }
  .syntax-footer {
    flex-wrap: wrap;
  }
}
</style>
