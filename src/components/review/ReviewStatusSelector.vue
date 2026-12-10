<script setup>
defineProps({
  modelValue: { type: String, default: null },
  disabled: { type: Boolean, default: false },
  pending: { type: Boolean, default: false },
})
defineEmits(['update:modelValue', 'submit'])
</script>
<template>
  <fieldset :disabled="disabled || pending">
    <legend>复习状态</legend>
    <div class="session-tabs">
      <button
        v-for="[value, label] in [
          ['forgot', '没掌握 · 1天'],
          ['uncertain', '不熟练 · 3天'],
          ['mastered', '已掌握'],
        ]"
        :key="value"
        type="button"
        :aria-pressed="modelValue === value"
        @click="$emit('update:modelValue', value)"
      >
        {{ label }}
      </button>
    </div>
    <button
      type="button"
      class="btn"
      :disabled="disabled || pending || !modelValue"
      :aria-busy="pending"
      @click="$emit('submit')"
    >
      {{ pending ? '正在保存…' : '提交状态' }}
    </button>
  </fieldset>
</template>
