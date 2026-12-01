<script setup>
import AppSidebar from '../components/layout/AppSidebar.vue'
import AppTopbar from '../components/layout/AppTopbar.vue'
import ToastHost from '../components/common/ToastHost.vue'
import { useWorkspaceStore } from '../stores/workspace.js'
const workspace = useWorkspaceStore()
</script>
<template>
  <div class="shell">
    <AppSidebar />
    <div class="main">
      <AppTopbar />
      <div class="sample-banner" role="status">开发样例／真实保存尚未接入</div>
      <main v-if="workspace.ready" id="main-content" class="content">
        <slot />
      </main>
      <p v-else role="status">正在加载共同基线…</p>
    </div>
    <ToastHost />
  </div>
</template>
