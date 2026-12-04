<script setup>
import { ref } from 'vue'
import SyntaxCodeEditor from '../common/SyntaxCodeEditor.vue'
defineProps({ question: { type: Object, required: true } })
const emit = defineEmits(['copy', 'update:mode'])
const mode = ref('both')
function changeMode(value) {
  mode.value = value
  emit('update:mode', value)
}
</script>

<template>
  <section class="card">
    <div class="row">
      <h2>代码对照</h2>
      <label
        >显示
        <select :value="mode" @change="changeMode($event.target.value)">
          <option value="both">错误代码与参考代码</option>
          <option value="wrongCode">错误代码</option>
          <option value="referenceCode">参考代码</option>
        </select>
      </label>
    </div>
    <div :class="['code-panels', { pair: mode === 'both' }]">
      <div
        v-for="(label, key) in {
          wrongCode: '错误代码',
          referenceCode: '参考代码',
        }"
        v-show="mode === 'both' || mode === key"
        :key="key"
      >
        <template v-if="question[key]">
          <SyntaxCodeEditor
            :model-value="question[key]"
            :language="question.language"
            :label="label"
            readonly
          />
          <button
            class="btn secondary copy"
            type="button"
            @click="$emit('copy', question[key])"
          >
            复制{{ label }}
          </button>
        </template>
        <div v-else class="code-empty">
          <h3>{{ label }}</h3>
          <p>未填写</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.code-panels {
  display: grid;
  gap: 14px;
}
.code-panels.pair {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.code-panels > div {
  min-width: 0;
}
.code-empty {
  border-radius: 9px;
  background: var(--cr-code-bg);
  color: var(--cr-code-text);
  padding: 14px;
}
.code-empty h3 {
  font-size: 15px;
}
.code-empty p {
  margin-bottom: 0;
}
.copy {
  margin-top: 8px;
}
label {
  margin: 8px 0;
  font-size: 14px;
}
@media (max-width: 900px) {
  .code-panels.pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
