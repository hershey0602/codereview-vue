<script setup>
import { useUiStore } from '../../stores/ui.js'
const ui = useUiStore()
const menus = [
  ['dashboard', '学习总览', '◈'],
  ['notebook', '我的错题本', '▤'],
  ['review', '开始复习', '◷'],
  ['practice', '强化训练', '⌘'],
  ['analytics', '学习分析', '▥'],
]
</script>
<template>
  <aside class="sidebar" :class="{ open: ui.navOpen }">
    <RouterLink class="logo" :to="{ name: 'dashboard' }"
      ><span class="logo-mark">&lt;/&gt;</span> CodeReview</RouterLink
    >
    <p class="brand-sub">编程学习工作台</p>
    <button
      v-if="ui.navOpen"
      class="mobile-close"
      type="button"
      @click="ui.navOpen = false"
    >
      关闭导航
    </button>
    <p class="nav-caption">学习空间</p>
    <nav aria-label="主导航">
      <RouterLink
        v-for="[name, label, icon] in menus"
        :key="name"
        :to="{ name }"
        class="nav-item"
        :class="{
          active:
            $route.name === name ||
            (name === 'notebook' && $route.path.startsWith('/notebook')),
        }"
        @click="ui.navOpen = false"
        ><span aria-hidden="true">{{ icon }}</span
        >{{ label }}</RouterLink
      >
    </nav>
    <div class="side-bottom">
      <strong>让每一次错误，都成为进步</strong>
      <p>记录 · 复盘 · 强化</p>
      <small>G0 公共开发基线</small>
    </div>
  </aside>
</template>
