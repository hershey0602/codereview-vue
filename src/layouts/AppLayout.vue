<script setup>
import { computed, ref, watch } from 'vue'
import AppSidebar from '../components/layout/AppSidebar.vue'
import AppTopbar from '../components/layout/AppTopbar.vue'
import ToastHost from '../components/common/ToastHost.vue'
import BaseButton from '../components/common/BaseButton.vue'
import BackupDialog from '../components/backup/BackupDialog.vue'
import { useWorkspaceStore } from '../stores/workspace.js'
import { useUiStore } from '../stores/ui.js'
import { exportDb, prepareImport } from '../services/backup.js'
const workspace = useWorkspaceStore(),
  ui = useUiStore(),
  busy = ref(false),
  preview = ref(null),
  error = ref(null),
  initError = ref(null)
const backupOpen = computed({
  get: () => ui.dialog?.name === 'backup',
  set: (value) => {
    if (!value) ui.closeDialog()
  },
})
watch(backupOpen, (open) => {
  if (!open) {
    preview.value = null
    error.value = null
  }
})
function download() {
  try {
    const { blob, fileName } = exportDb(workspace.db),
      url = URL.createObjectURL(blob),
      link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    ui.notify({ level: 'success', message: '备份已导出' })
  } catch {
    error.value = {
      code: 'INTERNAL_ERROR',
      message: '导出失败，请重试',
      retryable: true,
    }
  }
}
async function selectFile(file) {
  if (busy.value) return
  error.value = null
  preview.value = null
  if (file.size > 5 * 1024 * 1024) {
    error.value = {
      code: 'VALIDATION_ERROR',
      message: '文件不能超过 5 MiB',
      retryable: false,
    }
    return
  }
  busy.value = true
  try {
    const result = await prepareImport(file, workspace.db)
    if (result.ok) preview.value = result.value
    else error.value = result.error
  } catch {
    error.value = {
      code: 'INTERNAL_ERROR',
      message: '无法读取备份，请重试',
      retryable: true,
    }
  } finally {
    busy.value = false
  }
}
async function confirmReplace(previewId) {
  if (busy.value || !preview.value || preview.value.previewId !== previewId)
    return
  if (preview.value?.expectedRevision !== workspace.revision) {
    error.value = {
      code: 'STALE_REVISION',
      message: '当前数据已变化，请重新选择文件生成预览。',
      retryable: false,
    }
    return
  }
  busy.value = true
  error.value = null
  try {
    const result = await workspace.replaceFromImport(previewId)
    if (result.ok) {
      backupOpen.value = false
      ui.notify({ level: 'success', message: '备份已恢复' })
    } else error.value = result.error
  } catch {
    error.value = {
      code: 'INTERNAL_ERROR',
      message: '恢复失败，请重试',
      retryable: true,
    }
  } finally {
    busy.value = false
  }
}
function initialize(mode) {
  const result = workspace.initialize(mode)
  initError.value = result.ok ? null : result.error
}
function focusContent() {
  document.getElementById('main-content')?.focus()
}
</script>
<template>
  <div class="shell">
    <a class="skip-link" href="#main-content" @click.prevent="focusContent"
      >跳到主要内容</a
    ><AppSidebar />
    <div class="main">
      <AppTopbar />
      <div
        v-if="workspace.db.settings.mode === 'demo'"
        class="sample-banner"
        role="status"
      >
        演示数据 · 仅用于体验与开发
      </div>
      <main id="main-content" class="content" tabindex="-1">
        <section
          v-if="!workspace.ready"
          aria-busy="true"
          role="status"
          class="loading-panel"
        >
          <h1>正在加载学习空间…</h1>
          <div class="skeleton" />
          <div class="skeleton" />
        </section>
        <section v-else-if="workspace.initializationError" class="card">
          <h1>学习记录暂时无法读取</h1>
          <p role="alert">{{ workspace.initializationError.message }}</p>
          <BaseButton @click="ui.openDialog('backup')"
            >打开备份与恢复</BaseButton
          >
        </section>
        <section
          v-else-if="!workspace.db.settings.initialized"
          class="card initialize-panel"
        >
          <h1>开启你的学习空间</h1>
          <p>载入演示数据了解工作台，或从第一道错题开始。</p>
          <div>
            <BaseButton @click="initialize('demo')">载入演示数据</BaseButton
            ><BaseButton variant="secondary" @click="initialize('personal')"
              >空白开始</BaseButton
            >
          </div>
          <p v-if="initError" role="alert">{{ initError.message }}</p>
        </section>
        <slot v-else />
      </main>
      <p class="workspace-footer">CodeReview · 让错误成为理解的起点</p>
    </div>
    <BackupDialog
      v-model="backupOpen"
      :busy="busy"
      :preview="preview"
      :error="error"
      @export="download"
      @select-file="selectFile"
      @confirm-replace="confirmReplace"
    /><ToastHost />
  </div>
</template>
<style scoped>
.skip-link {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 100;
  background: white;
  padding: 8px 16px;
  transform: translateY(-150%);
}
.skip-link:focus {
  transform: none;
}
.initialize-panel > div {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.workspace-footer {
  text-align: center;
  color: var(--cr-muted);
  font-size: 12px;
  padding: 0 16px 28px;
  margin: 0;
}
.loading-panel {
  display: grid;
  gap: 20px;
}
.skeleton {
  height: 160px;
  background: var(--cr-border);
  border-radius: 16px;
  animation: pulse 1.5s ease-in-out infinite alternate;
}
@keyframes pulse {
  to {
    opacity: 0.4;
  }
}
</style>
