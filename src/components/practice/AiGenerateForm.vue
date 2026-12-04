<script setup>
import { ref } from 'vue'
import BaseDialog from '../common/BaseDialog.vue'
const props = defineProps({
  modelValue: { type: Object, required: true },
  catalog: { type: Object, required: true },
  pending: Boolean,
  availability: { type: Object, default: null },
  errors: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['update:modelValue', 'generate', 'cancel'])
const confirm = ref(false)
function generate() {
  confirm.value = false
  emit('generate')
}
function update(key, value) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}
function tag(id, checked) {
  update(
    'tagIds',
    checked
      ? [...props.modelValue.tagIds, id]
      : props.modelValue.tagIds.filter((x) => x !== id),
  )
}
</script>
<template>
  <form @submit.prevent="confirm = true">
    <p v-if="!availability?.generate" role="status">AI服务尚未连接</p>
    <fieldset :disabled="pending">
      <legend>考点标签（1–3个）</legend>
      <label v-for="item in catalog.tags" :key="item.id">
        <input
          type="checkbox"
          :checked="modelValue.tagIds.includes(item.id)"
          :disabled="
            !modelValue.tagIds.includes(item.id) &&
            modelValue.tagIds.length >= 3
          "
          @change="tag(item.id, $event.target.checked)"
        />{{ item.name }}
      </label>
    </fieldset>
    <div class="session-columns">
      <label
        >来源错题<select
          :value="modelValue.sourceQuestionId ?? ''"
          :disabled="pending"
          @change="update('sourceQuestionId', $event.target.value || null)"
        >
          <option value="">不指定</option>
          <option v-for="q in catalog.questions" :key="q.id" :value="q.id">
            {{ q.title }}
          </option>
        </select></label
      >
      <label
        >章节<select
          :value="modelValue.chapterId ?? ''"
          :disabled="pending"
          @change="update('chapterId', $event.target.value || null)"
        >
          <option value="">未归类</option>
          <option v-for="ch in catalog.chapters" :key="ch.id" :value="ch.id">
            {{ ch.name }}
          </option>
        </select></label
      >
      <label
        >语言<select
          :value="modelValue.language"
          :disabled="pending"
          @change="update('language', $event.target.value)"
        >
          <option
            v-for="lang in ['javascript', 'python', 'java', 'cpp', 'other']"
            :key="lang"
          >
            {{ lang }}
          </option>
        </select></label
      >
      <label
        >难度<select
          :value="modelValue.difficulty"
          :disabled="pending"
          @change="update('difficulty', $event.target.value)"
        >
          <option value="easy">简单</option>
          <option value="medium">中等</option>
          <option value="hard">困难</option>
        </select></label
      >
      <label
        >方向<select
          :value="modelValue.direction"
          :disabled="pending"
          @change="update('direction', $event.target.value)"
        >
          <option value="same">同类巩固</option>
          <option value="advanced">进阶训练</option>
        </select></label
      >
      <label
        >题目数量<input
          type="number"
          min="1"
          max="3"
          step="1"
          :value="modelValue.count"
          :disabled="pending"
          @input="update('count', Number($event.target.value))"
      /></label>
    </div>
    <p v-for="(message, key) in errors" :key="key" role="alert">
      {{ message }}
    </p>
    <div class="session-toolbar">
      <button
        type="submit"
        class="btn"
        :disabled="
          pending || !availability?.generate || !modelValue.tagIds.length
        "
      >
        生成编程题
      </button>
      <button
        v-if="pending"
        type="button"
        class="btn secondary"
        @click="$emit('cancel')"
      >
        取消生成
      </button>
    </div>
    <BaseDialog v-model="confirm" title="确认发送给 AI">
      <p>
        将发送选定的题干、笔记、标签、语言和难度；代码不会发送。生成结果需要人工核验。
      </p>
      <button type="button" class="btn" @click="generate">确认生成</button>
      <button type="button" class="btn secondary" @click="confirm = false">
        取消
      </button>
    </BaseDialog>
  </form>
</template>
<style scoped>
select {
  display: block;
  width: 100%;
}
label {
  min-width: 0;
}
</style>
