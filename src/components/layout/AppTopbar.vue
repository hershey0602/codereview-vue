<script setup>
import { useUiStore } from '../../stores/ui.js'
const ui = useUiStore()
</script>
<template>
  <header class="topbar">
    <button
      class="mobile-toggle"
      type="button"
      :aria-expanded="ui.navOpen"
      aria-label="打开导航"
      @click="ui.navOpen = !ui.navOpen"
    >
      ☰</button
    ><span
      >学习空间 / <b>{{ $route.meta.title }}</b></span
    ><span class="muted">CodeReview · G0</span>
  </header>
</template>
