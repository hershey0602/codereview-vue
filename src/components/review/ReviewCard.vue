<script setup>
import SyntaxCodeEditor from '../common/SyntaxCodeEditor.vue'
defineProps({
  questionSnapshot: { type: Object, required: true },
  answerCode: { type: String, default: '' },
  revealed: Boolean,
  readonly: Boolean,
})
defineEmits(['update:answerCode', 'requestReveal', 'askAi'])
</script>
<template>
  <article>
    <h2>{{ questionSnapshot.title }}</h2>
    <div class="session-meta">
      <span>{{ questionSnapshot.language }}</span><span>{{
        questionSnapshot.difficulty
      }}</span>
    </div>
    <p class="session-prose">{{ questionSnapshot.description }}</p>
    <div class="session-columns">
      <section v-if="questionSnapshot.sampleInput">
        <h3>输入样例</h3>
        <pre class="session-sample">{{ questionSnapshot.sampleInput }}</pre>
      </section>
      <section v-if="questionSnapshot.sampleOutput">
        <h3>输出样例</h3>
        <pre class="session-sample">{{ questionSnapshot.sampleOutput }}</pre>
      </section>
    </div>
    <img
      v-if="questionSnapshot.mergedImage"
      :src="questionSnapshot.mergedImage.dataUrl"
      alt="题面截图"
    />
    <details v-if="questionSnapshot.wrongCode">
      <summary>查看原错误代码</summary>
      <SyntaxCodeEditor
        :model-value="questionSnapshot.wrongCode"
        :language="questionSnapshot.language"
        readonly
        label="原错误代码"
      />
    </details>
    <SyntaxCodeEditor
      :model-value="answerCode"
      :language="questionSnapshot.language"
      :readonly="readonly"
      label="重新作答"
      placeholder="编写你的代码，不会执行"
      @update:model-value="$emit('update:answerCode', $event)"
    />
    <div class="session-toolbar">
      <button
        v-if="!revealed"
        type="button"
        class="btn"
        :disabled="readonly"
        @click="$emit('requestReveal')"
      >
        查看参考实现
      </button>
      <button type="button" class="btn secondary" @click="$emit('askAi')">
        向 AI 提问
      </button>
    </div>
    <section v-if="revealed" class="session-section">
      <SyntaxCodeEditor
        v-if="questionSnapshot.referenceCode"
        :model-value="questionSnapshot.referenceCode"
        :language="questionSnapshot.language"
        readonly
        label="参考实现"
      />
      <p v-else class="muted">这道题尚未填写参考实现，可回到原题补充。</p>
      <template v-if="questionSnapshot.note"
        ><h3>笔记</h3>
        <p class="session-prose">{{ questionSnapshot.note }}</p></template
      >
    </section>
  </article>
</template>
