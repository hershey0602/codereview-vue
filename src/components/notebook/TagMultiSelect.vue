<script setup>
import { computed, ref } from 'vue'
const props = defineProps({
  tagIds: { type: Array, required: true },
  options: { type: Array, required: true },
  max: { type: Number, default: Infinity },
  label: { type: String, default: '标签' },
})
const emit = defineEmits(['update:tagIds', 'createTag'])
const search = ref('')
const visible = computed(() =>
  props.options.filter(
    (tag) =>
      props.tagIds.includes(tag.id) ||
      tag.name.toLowerCase().includes(search.value.trim().toLowerCase()),
  ),
)
function toggle(id) {
  if (props.tagIds.includes(id))
    emit(
      'update:tagIds',
      props.tagIds.filter((selected) => selected !== id),
    )
  else if (props.tagIds.length < props.max)
    emit('update:tagIds', [...props.tagIds, id])
}
</script>

<template>
  <details class="tag-picker">
    <summary>
      {{ label }}{{ tagIds.length ? ` · 已选 ${tagIds.length}` : '' }}
    </summary>
    <div class="tag-content">
      <input
        v-model="search"
        type="search"
        aria-label="搜索标签"
        placeholder="搜索标签"
      />
      <div class="tag-options">
        <label v-for="tag in visible" :key="tag.id">
          <input
            type="checkbox"
            :checked="tagIds.includes(tag.id)"
            :disabled="tagIds.length >= max && !tagIds.includes(tag.id)"
            @change="toggle(tag.id)"
          />
          {{ tag.name }}
        </label>
        <p v-if="!visible.length" class="muted">
          {{ options.length ? '没有匹配的标签。' : '还没有标签。' }}
        </p>
      </div>
      <p v-if="tagIds.length >= max" class="muted">最多选 {{ max }} 个标签。</p>
      <button class="btn secondary" type="button" @click="$emit('createTag')">
        新建标签
      </button>
    </div>
  </details>
</template>

<style scoped>
.tag-picker {
  border: 1px solid var(--cr-border);
  border-radius: 9px;
  background: var(--cr-surface);
}
summary {
  cursor: pointer;
  padding: 8px 12px;
  min-height: 40px;
  overflow-wrap: anywhere;
}
.tag-content {
  padding: 0 10px 10px;
}
.tag-content > input {
  width: 100%;
}
.tag-options {
  max-height: 220px;
  overflow: auto;
}
label {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0;
  padding: 4px 0;
  min-height: 34px;
  overflow-wrap: anywhere;
}
p {
  margin: 8px 0;
  font-size: 14px;
}
</style>
