<script setup>
import SyntaxCodeEditor from '../common/SyntaxCodeEditor.vue'
defineProps({
  exercise: { type: Object, required: true },
  code: { type: String, default: '' },
  revealed: Boolean,
  submitted: Boolean,
})
defineEmits(['update:code', 'requestReveal'])
</script>
<template>
  <article>
    <h2>{{ exercise.title }}</h2>
    <p class="muted">
      {{
        exercise.sourceType === 'ai'
          ? 'AI生成·答案待核验'
          : exercise.verified
            ? '本地题目'
            : '本地题目·待核验'
      }}
      · {{ exercise.language }} · {{ exercise.difficulty }}
    </p>
    <p class="session-prose">{{ exercise.description }}</p>
    <div class="session-columns">
      <section v-if="exercise.sampleInput">
        <h3>输入样例</h3>
        <pre class="session-sample">{{ exercise.sampleInput }}</pre>
      </section>
      <section v-if="exercise.sampleOutput">
        <h3>输出样例</h3>
        <pre class="session-sample">{{ exercise.sampleOutput }}</pre>
      </section>
    </div>
    <SyntaxCodeEditor
      :model-value="code"
      :language="exercise.language"
      label="训练代码"
      :readonly="submitted"
      placeholder="编写你的代码，不会执行"
      @update:model-value="$emit('update:code', $event)"
    />
    <button
      v-if="!revealed"
      type="button"
      class="btn"
      :disabled="submitted"
      @click="$emit('requestReveal')"
    >
      查看参考实现
    </button>
    <section v-if="revealed" class="session-section">
      <SyntaxCodeEditor
        :model-value="exercise.referenceCode"
        :language="exercise.language"
        readonly
        label="参考实现"
      />
      <template v-if="exercise.explanation"
        ><h3>解析</h3>
        <p class="session-prose">{{ exercise.explanation }}</p></template
      >
    </section>
  </article>
</template>
