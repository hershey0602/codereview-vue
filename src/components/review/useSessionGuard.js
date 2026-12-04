import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'

export function useSessionGuard(dirty, pending, reset) {
  const open = ref(false)
  let resolveLeave = null
  const blocked = computed(() => pending())
  function beforeUnload(event) {
    if (dirty() || pending()) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  function ask() {
    if (pending()) return Promise.resolve(false)
    if (!dirty()) return Promise.resolve(true)
    open.value = true
    return new Promise((resolve) => {
      resolveLeave = resolve
    })
  }
  function decide(leave) {
    open.value = false
    resolveLeave?.(leave)
    resolveLeave = null
  }
  async function exit() {
    if (await ask()) reset()
  }
  async function leave() {
    const leave = await ask()
    if (leave) reset()
    return leave
  }
  onBeforeRouteLeave(leave)
  onBeforeRouteUpdate(leave)
  watch(open, (value) => {
    if (!value && resolveLeave) decide(false)
  })
  onMounted(() => window.addEventListener('beforeunload', beforeUnload))
  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', beforeUnload)
    decide(false)
  })
  return { open, blocked, exit, decide }
}
