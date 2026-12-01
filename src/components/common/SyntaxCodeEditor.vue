<!-- Owner A; frozen Props/Emits scaffold. -->
<script setup>
defineProps({
  modelValue: { type: String, default: '' },
  language: { type: String, default: '' },
  readonly: { type: Boolean, default: false },
  maxLength: { type: Number, default: 20000 },
  label: { type: String, default: '' },
  placeholder: { type: String, default: '' },
})
defineEmits(['update:modelValue', 'blur'])
</script>
<template>
  <section class="code-editor">
    <label>{{ label }} · {{ language }}</label>
    <p>G0 编辑器占位 · 语法着色由 A 在 G1 实现</p>
    <textarea
      :value="modelValue"
      :readonly="readonly"
      :maxlength="maxLength"
      :aria-label="label"
      :placeholder="placeholder"
      spellcheck="false"
      @input="$emit('update:modelValue', $event.target.value)"
      @blur="$emit('blur')"
    />
  </section>
</template>
