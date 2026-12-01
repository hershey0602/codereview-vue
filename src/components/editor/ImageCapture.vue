<script setup>
import { ref, useId } from 'vue'
const props = defineProps({
  images: { type: Array, default: () => [] },
  mergedImage: { type: Object, default: null },
  busy: Boolean,
  error: { type: Object, default: null },
})
const emit = defineEmits(['addFiles', 'move', 'remove'])
const id = useId(),
  input = ref(),
  feedback = ref('')
function add(files) {
  if (props.busy) return
  const list = Array.from(files ?? [])
  if (!list.length) return
  if (props.images.length + list.length > 8) {
    feedback.value = '最多添加 8 张截图，请先移除部分图片。'
    return
  }
  feedback.value = ''
  emit('addFiles', list)
}
function paste(event) {
  const files = Array.from(event.clipboardData?.items ?? [])
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter(Boolean)
  if (files.length) {
    event.preventDefault()
    add(files)
  }
}
</script>
<template>
  <section class="image-capture" :aria-busy="busy">
    <div
      class="capture-zone"
      tabindex="0"
      role="group"
      aria-label="题目截图粘贴区"
      @paste="paste"
      @dragover.prevent
      @drop.prevent="(event) => add(event.dataTransfer.files)"
    >
      <span class="capture-symbol" aria-hidden="true">▧</span>
      <h3>长题目，分几张截图也可以。</h3>
      <p>点击这里后按 Ctrl / ⌘ + V，或选择多张图片。按添加顺序自动纵向拼接。</p>
      <input
        :id="id"
        ref="input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        :disabled="busy"
        @change="
          (event) => {
            add(event.target.files)
            event.target.value = ''
          }
        "
      />
      <button
        type="button"
        class="btn secondary"
        :disabled="busy"
        @click="input.click()"
      >
        {{ busy ? '正在拼接…' : '选择题目截图' }}</button><small
        >仅本机处理 · 每张最多 4 MB，最多 8 张 · 图片不会自动转为文字</small
      >
    </div>
    <p v-if="error || feedback" class="error-copy" role="alert">
      {{ error?.message || feedback }}
    </p>
    <p v-if="busy" role="status">正在拼接，请稍候…</p>
    <ol v-if="images.length" class="image-order">
      <li v-for="(image, index) in images" :key="image.id">
        <img :src="image.dataUrl" :alt="`第 ${index + 1} 张题目截图`" /><span
          class="image-number"
          >{{ index + 1 }}</span
        >
        <div>
          <button
            type="button"
            :aria-label="`上移第 ${index + 1} 张截图`"
            :disabled="busy || index === 0"
            @click="$emit('move', { id: image.id, toIndex: index - 1 })"
          >
            上移</button
          ><button
            type="button"
            :aria-label="`下移第 ${index + 1} 张截图`"
            :disabled="busy || index === images.length - 1"
            @click="$emit('move', { id: image.id, toIndex: index + 1 })"
          >
            下移</button
          ><button
            type="button"
            :aria-label="`移除第 ${index + 1} 张截图`"
            :disabled="busy"
            @click="$emit('remove', image.id)"
          >
            移除
          </button>
        </div>
      </li>
    </ol>
    <details v-if="mergedImage" class="merged-preview">
      <summary>展开查看完整拼接结果</summary>
      <img :src="mergedImage.dataUrl" alt="按截图顺序纵向拼接的完整题目" />
    </details>
  </section>
</template>
<style scoped>
.capture-zone {
  padding: 28px 20px;
  text-align: center;
  border: 1px dashed #ccc0e5;
  border-radius: 13px;
  background: linear-gradient(130deg, #faf8ff, #fcfdff);
}
.capture-symbol {
  font-size: 32px;
  color: var(--cr-primary);
}
.capture-zone h3 {
  font-size: 16px;
}
.capture-zone p {
  font-size: 14px;
  color: var(--cr-muted);
  max-width: 440px;
  margin: 10px auto 18px;
}
.capture-zone small {
  display: block;
  font-size: 12px;
  color: var(--cr-muted);
  margin-top: 12px;
}
.capture-zone input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.image-order {
  list-style: none;
  margin: 20px 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.image-order li {
  position: relative;
  min-width: 0;
  border: 1px solid var(--cr-border);
  border-radius: 9px;
  overflow: hidden;
}
.image-order img {
  width: 100%;
  height: 120px;
  object-fit: cover;
  object-position: top;
  display: block;
}
.image-number {
  position: absolute;
  top: 6px;
  left: 6px;
  background: var(--cr-primary);
  color: #fff;
  border-radius: 5px;
  padding: 1px 7px;
}
.image-order li > div {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  padding: 6px;
  gap: 4px;
}
.image-order button {
  border: 0;
  background: transparent;
  color: var(--cr-primary);
  font-size: 14px;
  padding: 4px;
}
.merged-preview img {
  display: block;
  width: 100%;
  height: auto;
  margin-top: 12px;
}
.error-copy {
  color: var(--cr-danger);
  font-size: 14px;
}
@media (max-width: 767px) {
  .image-order {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
