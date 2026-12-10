<script setup>
import { computed } from 'vue'
import { isScreenshotUrl } from '../../domain/commands/notebook.js'
const props = defineProps({ question: { type: Object, required: true } })
const merged = computed(() =>
  isScreenshotUrl(props.question.mergedImage?.dataUrl)
    ? props.question.mergedImage
    : null,
)
const images = computed(() =>
  props.question.images
    .filter((item) => isScreenshotUrl(item.dataUrl))
    .toSorted((a, b) => a.order - b.order),
)
</script>

<template>
  <section class="card">
    <h2>题面</h2>
    <p v-if="question.description" class="description">
      {{ question.description }}
    </p>
    <div v-if="question.sampleInput || question.sampleOutput" class="samples">
      <div v-if="question.sampleInput">
        <h3>输入样例</h3>
        <pre>{{ question.sampleInput }}</pre>
      </div>
      <div v-if="question.sampleOutput">
        <h3>输出样例</h3>
        <pre>{{ question.sampleOutput }}</pre>
      </div>
    </div>
    <figure v-if="merged">
      <img
        :src="merged.dataUrl"
        :width="merged.width"
        :height="merged.height"
        alt="完整题目拼接截图"
      />
    </figure>
    <template v-else>
      <figure v-for="(image, index) in images" :key="image.id">
        <img
          :src="image.dataUrl"
          :width="image.width"
          :height="image.height"
          :alt="`第 ${index + 1} 张题目截图`"
        />
      </figure>
    </template>
    <details v-if="question.rawStatement">
      <summary>查看原始题面</summary>
      <pre>{{ question.rawStatement }}</pre>
    </details>
  </section>
</template>

<style scoped>
.description {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.samples {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 14px 0;
}
.samples > div {
  min-width: 0;
  border: 1px solid var(--cr-border);
  border-radius: 9px;
  padding: 10px 12px;
}
h3 {
  font-size: 14px;
}
pre {
  margin: 8px 0 0;
}
figure {
  margin: 16px 0;
}
img {
  display: block;
  max-width: 100%;
  height: auto;
}
summary {
  cursor: pointer;
  color: var(--cr-primary);
}
@media (max-width: 560px) {
  .samples {
    grid-template-columns: 1fr;
  }
}
</style>
