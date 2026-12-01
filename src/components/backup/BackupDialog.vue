<script setup>
import { ref } from 'vue'
import BaseDialog from '../common/BaseDialog.vue'
import BaseButton from '../common/BaseButton.vue'
import ImportPreview from './ImportPreview.vue'
const props = defineProps({
  modelValue: Boolean,
  busy: Boolean,
  preview: { type: Object, default: null },
  error: { type: Object, default: null },
})
const emit = defineEmits([
  'update:modelValue',
  'export',
  'selectFile',
  'confirmReplace',
])
const fileInput = ref(),
  fileError = ref('')
function choose(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    fileError.value = '文件不能超过 5 MiB'
    return
  }
  fileError.value = ''
  emit('selectFile', file)
}
</script>
<template>
  <BaseDialog
    :model-value="modelValue"
    title="数据备份与恢复"
    :busy="busy"
    @update:model-value="$emit('update:modelValue', $event)"
    ><section class="backup-section">
      <h3>导出当前记录</h3>
      <p>保存课程、章节、标签、错题、截图与学习记录。</p>
      <BaseButton :disabled="busy" @click="$emit('export')"
        >导出 JSON 备份</BaseButton
      >
    </section>
    <section class="backup-section">
      <h3>恢复备份</h3>
      <p>选择 JSON 文件，查看校验后的预览，再确认覆盖。</p>
      <input
        ref="fileInput"
        class="file-input"
        type="file"
        accept=".json,application/json"
        :disabled="busy"
        aria-label="选择 JSON 备份"
        @change="choose"
      /><BaseButton
        variant="secondary"
        :loading="busy"
        @click="fileInput.click()"
        >选择备份文件</BaseButton
      ><ImportPreview v-if="preview" :preview="preview" />
      <p v-if="props.error || fileError" class="error-copy" role="alert">
        {{ props.error?.message || fileError }}
      </p>
      <BaseButton
        v-if="preview"
        variant="danger"
        :loading="busy"
        @click="$emit('confirmReplace', preview.previewId)"
        >确认覆盖当前数据</BaseButton
      >
    </section></BaseDialog
  >
</template>
<style scoped>
.backup-section {
  padding: 20px 0;
  border-top: 1px solid var(--cr-border);
}
.backup-section:first-of-type {
  margin-top: 20px;
}
.backup-section p {
  font-size: 14px;
  color: var(--cr-muted);
}
.file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
}
.error-copy {
  color: var(--cr-danger) !important;
}
</style>
