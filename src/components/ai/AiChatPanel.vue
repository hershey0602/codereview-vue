<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import BaseDialog from '../common/BaseDialog.vue'
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  context: { type: Object, default: null },
  messages: { type: Array, default: () => [] },
  pending: { type: Boolean, default: false },
  availability: { type: Object, default: null },
  error: { type: Object, default: null },
})
const emit = defineEmits([
  'update:modelValue',
  'send',
  'cancel',
  'retry',
  'clear',
])
const draft = ref(''),
  includeCode = ref(false),
  consent = ref(false),
  composer = ref(null)
const list = ref(null),
  panel = ref(null),
  stickToBottom = ref(true),
  sentDraft = ref(null)
const canSend = computed(
  () =>
    !props.pending &&
    !!draft.value.trim() &&
    Array.from(draft.value).length <= 2000 &&
    consent.value &&
    props.availability?.chat,
)
function send() {
  if (!canSend.value) return
  sentDraft.value = draft.value
  emit('send', { text: draft.value, includeCode: includeCode.value })
}
function suggest(text) {
  draft.value = text
  composer.value?.focus()
}
function keydown(event) {
  if (
    event.key === 'Enter' &&
    !event.shiftKey &&
    !event.isComposing &&
    event.keyCode !== 229
  ) {
    event.preventDefault()
    send()
  }
}
function trapFocus(event) {
  if (event.key !== 'Tab' || !props.modelValue) return
  const root = panel.value?.$el
  if (!root) return
  const controls = [
    ...root.querySelectorAll(
      'button, a[href], input, select, textarea, [tabindex]',
    ),
  ].filter((element) => {
    if (
      element.tabIndex < 0 ||
      element.matches(':disabled') ||
      element.closest('[hidden], [inert], [aria-hidden="true"]')
    )
      return false
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.display === 'none' || style.visibility !== 'visible')
        return false
    }
    return true
  })
  if (!controls.length) return
  event.preventDefault()
  const index = controls.indexOf(document.activeElement)
  const next =
    index < 0
      ? event.shiftKey
        ? controls.length - 1
        : 0
      : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length
  controls[next].focus()
}
watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      await nextTick()
      composer.value?.focus()
    }
  },
)
watch(
  () => props.context?.id,
  () => {
    draft.value = ''
    consent.value = false
    includeCode.value = false
  },
)
watch(
  () => props.messages.at(-1)?.id,
  async () => {
    if (
      props.messages.at(-1)?.role === 'assistant' &&
      draft.value === sentDraft.value
    ) {
      draft.value = ''
      sentDraft.value = null
    }
    await nextTick()
    if (stickToBottom.value && list.value)
      list.value.scrollTop = list.value.scrollHeight
  },
)
</script>
<template>
  <BaseDialog
    ref="panel"
    :model-value="modelValue"
    title="与这道题聊一聊"
    class="ai-panel"
    @update:model-value="$emit('update:modelValue', $event)"
    @keydown="trapFocus"
  >
    <p class="muted">CodeReview 学习助手</p>
    <section class="context">
      <strong>{{ context?.title }}</strong>
      <p>{{ context?.language }} · {{ context?.tagNames?.join('、') }}</p>
    </section>
    <p v-if="!availability?.chat" role="status">AI服务尚未连接</p>
    <div class="suggestions">
      <button
        v-for="text in [
          '这道题的关键思路是什么？',
          '帮我分析边界情况',
          '先给提示，不要直接给答案',
        ]"
        :key="text"
        type="button"
        :disabled="pending"
        @click="suggest(text)"
      >
        {{ text }}
      </button>
    </div>
    <div
      ref="list"
      class="messages"
      role="log"
      aria-label="当前题目对话"
      @scroll="
        stickToBottom =
          list.scrollHeight - list.scrollTop - list.clientHeight < 48
      "
    >
      <p v-if="!messages.length" class="muted">当前题目还没有对话。</p>
      <article
        v-for="message in messages"
        :key="message.id"
        :class="message.role"
      >
        <strong>{{ message.role === 'user' ? '你' : 'AI 助手' }}</strong>
        <p>{{ message.content }}</p>
      </article>
      <p v-if="pending" role="status">正在等待回复…</p>
    </div>
    <p v-if="error" role="alert" class="error">{{ error.message }}</p>
    <label
      >你的问题<textarea
        ref="composer"
        v-model="draft"
        :disabled="pending"
        rows="3"
        maxlength="2000"
        placeholder="描述你的疑惑…"
        @keydown="keydown"
      />
    </label>
    <p class="muted">
      {{ Array.from(draft).length }}/2000 ·
      对话仅在当前页面会话保留，刷新后丢失。
    </p>
    <label
      ><input
        v-model="consent"
        type="checkbox"
        :disabled="pending"
      />允许发送题干、标签、笔记和本次提问</label
    >
    <label
      ><input
        v-model="includeCode"
        type="checkbox"
        :disabled="pending"
      />同时发送原错误代码</label
    >
    <div class="actions">
      <button type="button" class="btn" :disabled="!canSend" @click="send">
        向 AI 提问
      </button>
      <button
        v-if="pending"
        type="button"
        class="btn secondary"
        @click="$emit('cancel')"
      >
        取消生成
      </button>
      <button
        v-if="error && availability?.chat && !pending"
        type="button"
        class="btn secondary"
        :disabled="!canSend"
        @click="send"
      >
        重试
      </button>
      <button
        type="button"
        class="btn secondary"
        :disabled="pending || !messages.length"
        @click="$emit('clear')"
      >
        清空当前会话
      </button>
    </div>
    <p class="muted">AI 内容需要人工核验。</p>
  </BaseDialog>
</template>
<style scoped>
.ai-panel {
  position: fixed;
  inset: 0 0 0 auto;
  margin: 0;
  width: min(420px, 100%);
  max-width: 100%;
  height: 100dvh;
  max-height: 100dvh;
  border-radius: 0;
  overflow: auto;
}
.context {
  padding: 12px;
  background: var(--cr-primary-soft);
  border-radius: 8px;
  overflow-wrap: anywhere;
}
.suggestions {
  display: grid;
  gap: 8px;
  margin: 16px 0;
}
.suggestions button {
  background: var(--cr-surface);
  border: 1px solid var(--cr-border);
  border-radius: 8px;
  padding: 8px;
  text-align: left;
}
.messages {
  max-height: 35dvh;
  min-height: 120px;
  overflow: auto;
}
.messages article {
  border-bottom: 1px solid var(--cr-border);
  padding: 12px 0;
}
.messages p {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.user strong {
  color: var(--cr-primary);
}
textarea {
  width: 100%;
  display: block;
}
label:has(input) {
  font-size: 13px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.muted {
  font-size: 13px;
}
.error {
  color: var(--cr-danger);
}
</style>
