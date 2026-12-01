<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useUiStore } from '../../stores/ui.js'
import { useWorkspaceStore } from '../../stores/workspace.js'
import { buildQueue } from '../../domain/reviewRules.js'
import { useClock } from '../../composables/useClock.js'
import AppIcon from '../common/AppIcon.vue'
const ui = useUiStore(),
  workspace = useWorkspaceStore(),
  { today } = useClock(),
  panel = ref()
const menus = [
  ['dashboard', '学习总览', 'home'],
  ['notebook', '我的错题本', 'book'],
  ['review', '开始复习', 'clock'],
  ['practice', '强化训练', 'spark'],
  ['analytics', '学习分析', 'chart'],
]
const due = computed(() => {
  try {
    return today.value
      ? buildQueue(workspace.db, { mode: 'due' }, today.value).length
      : null
  } catch {
    return null
  }
})
let trigger,
  previousOverflow = ''
watch(
  () => ui.navOpen,
  async (open) => {
    if (open) {
      trigger = document.activeElement
      previousOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      await nextTick()
      panel.value?.querySelector('button')?.focus()
    } else {
      document.body.style.overflow = previousOverflow
      trigger?.focus()
    }
  },
)
function keydown(event) {
  if (event.key === 'Escape') {
    ui.navOpen = false
    return
  }
  if (event.key !== 'Tab' || !ui.navOpen) return
  const items = Array.from(
    panel.value.querySelectorAll('a,button:not(:disabled)'),
  )
  const first = items[0],
    last = items.at(-1)
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow
})
</script>
<template>
  <div v-if="ui.navOpen" class="nav-backdrop" @click="ui.navOpen = false" />
  <aside
    ref="panel"
    class="sidebar"
    :class="{ open: ui.navOpen }"
    :role="ui.navOpen ? 'dialog' : undefined"
    :aria-modal="ui.navOpen ? true : undefined"
    aria-label="学习空间导航"
    @keydown="keydown"
  >
    <RouterLink
      class="logo"
      :to="{ name: 'dashboard' }"
      @click="ui.navOpen = false"
      ><span class="logo-mark"><AppIcon name="code" :size="22" /></span
      >CodeReview</RouterLink
    >
    <p class="brand-sub">RETHINK. REVIEW. GROW.</p>
    <button
      v-if="ui.navOpen"
      class="mobile-close"
      type="button"
      aria-label="关闭导航"
      @click="ui.navOpen = false"
    >
      <AppIcon name="close" />
    </button>
    <p class="nav-caption">WORKSPACE</p>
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
        ><AppIcon :name="icon" />{{ label
        }}<span v-if="name === 'review' && due" class="nav-count">{{
          due
        }}</span></RouterLink
      >
    </nav>
    <div class="side-bottom">
      <div class="side-tip">
        <strong>每一道错题，都值得理解。</strong>
        <p>把错误留下，把理解带走。</p>
      </div>
      <button
        type="button"
        class="nav-item backup-entry"
        @click="
          () => {
            ui.openDialog('backup')
            ui.navOpen = false
          }
        "
      >
        <AppIcon name="backup" />备份与恢复
      </button>
      <div class="side-profile">
        <span class="avatar">CR</span>
        <div>我的学习空间<small>LOCAL WORKSPACE</small></div>
      </div>
    </div>
  </aside>
</template>
<style scoped>
.logo {
  letter-spacing: -0.8px;
}
.logo-mark {
  display: grid;
  place-items: center;
  width: 29px;
  height: 29px;
  background: linear-gradient(140deg, #8b7aed, #5549c6);
  padding: 0;
  box-shadow: 0 5px 12px #6a5be726;
}
.brand-sub {
  font-size: 10px;
  letter-spacing: 1.3px;
  margin: 8px 0 28px;
}
.nav-caption {
  font-size: 11px;
  letter-spacing: 1.5px;
}
.nav-item {
  position: relative;
  padding: 13px 14px;
}
.nav-item.active {
  background: linear-gradient(90deg, #ece8ff, #f5f3ff);
  box-shadow: inset 3px 0 #7f70dd;
}
.nav-count {
  margin-left: auto;
  font-size: 12px;
  padding: 0 6px;
  border-radius: 5px;
  background: #e4ddff;
}
.side-bottom {
  padding: 20px 5px 0;
}
.side-tip {
  padding: 15px;
  border: 1px solid var(--cr-border);
  background: #f7f8fe;
  border-radius: 12px;
}
.side-tip strong {
  font-size: 13px;
}
.side-tip p {
  font-size: 12px;
  margin: 6px 0 0;
}
.backup-entry {
  width: 100%;
  border: 0;
  background: none;
  text-align: left;
  margin-top: 16px;
}
.side-profile {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 20px 8px;
  color: var(--cr-muted);
  font-size: 12px;
}
.side-profile small {
  display: block;
  font-size: 10px;
  margin-top: 3px;
}
.avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--cr-primary-soft);
  color: var(--cr-primary);
  font-size: 12px;
  flex-shrink: 0;
}
.mobile-close {
  position: absolute;
  right: 10px;
  top: 8px;
  border: 0;
  background: none;
}
.nav-backdrop {
  position: fixed;
  inset: 0;
  background: #20263b66;
  z-index: 15;
}
.sidebar {
  z-index: 20;
}
@media (max-height: 700px) {
  .side-tip {
    display: none;
  }
  .sidebar {
    overflow: auto;
  }
}
@media (min-width: 768px) {
  .nav-backdrop {
    display: none;
  }
}
</style>
