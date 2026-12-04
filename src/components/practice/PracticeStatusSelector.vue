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
    <legend>训练自评</legend>
    <div class="session-tabs">
      <button
        v-for="[value, label] in [
          ['needs_work', '需加强'],
          ['partial', '部分理解'],
          ['understood', '理解'],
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
