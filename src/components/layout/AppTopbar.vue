<script setup>
import { useUiStore } from '../../stores/ui.js'
import AppIcon from '../common/AppIcon.vue'
const ui = useUiStore()
</script>
<template>
  <header class="topbar">
    <button
      class="mobile-toggle"
      type="button"
      :aria-expanded="ui.navOpen"
      aria-label="打开导航"
      @click="ui.navOpen = true"
    >
      <AppIcon name="menu" :size="22" />
    </button>
    <nav class="breadcrumbs" aria-label="面包屑">
      <RouterLink :to="{ name: 'dashboard' }">学习空间</RouterLink
      ><span aria-hidden="true">/</span
      ><RouterLink
        v-if="$route.name?.startsWith('question-')"
        :to="{ name: 'notebook' }"
        >我的错题本</RouterLink
      ><span v-if="$route.name?.startsWith('question-')" aria-hidden="true"
        >/</span
      ><b>{{ $route.meta.title }}</b>
    </nav>
    <div class="top-actions">
      <span>我的学习空间</span
      ><button
        type="button"
        aria-label="备份与恢复"
        @click="ui.openDialog('backup')"
      >
        <AppIcon name="backup" :size="20" /></button
      ><span class="avatar">CR</span>
    </div>
  </header>
</template>
<style scoped>
.topbar {
  background: #ffffffcc;
  backdrop-filter: blur(12px);
}
.breadcrumbs {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  font-size: 13px;
}
.breadcrumbs > a {
  color: var(--cr-muted);
}
.breadcrumbs > b {
  font-weight: 400;
  white-space: nowrap;
}
.top-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  color: var(--cr-muted);
  font-size: 12px;
}
.top-actions > button,
.mobile-toggle {
  border: 0;
  background: none;
  color: var(--cr-muted);
  padding: 5px;
  display: grid;
  place-items: center;
}
.mobile-toggle {
  display: none;
}
.avatar {
  width: 30px;
  height: 30px;
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
}
@media (max-width: 767px) {
  .mobile-toggle {
    display: grid;
  }
  .top-actions > span:first-child {
    display: none;
  }
  .top-actions {
    gap: 9px;
  }
  .breadcrumbs > a,
  .breadcrumbs > span {
    display: none;
  }
  .topbar {
    gap: 8px;
  }
  .breadcrumbs {
    flex: 1;
  }
}
</style>
