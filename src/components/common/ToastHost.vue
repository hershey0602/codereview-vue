<script setup>
import { useUiStore } from '../../stores/ui.js'
const ui = useUiStore()
</script>
<template>
  <div class="toast-host" aria-live="polite">
    <div
      v-for="toast in ui.toasts"
      :key="toast.id"
      class="toast"
      :role="toast.level === 'error' ? 'alert' : 'status'"
    >
      {{ toast.message
      }}<button
        type="button"
        aria-label="关闭提示"
        @click="ui.toasts = ui.toasts.filter((t) => t.id !== toast.id)"
      >
        ×
      </button>
    </div>
  </div>
</template>
