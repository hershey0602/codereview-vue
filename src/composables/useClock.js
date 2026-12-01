import { computed, onScopeDispose, ref } from 'vue'
import { localDay } from '../domain/dates.js'
export function useClock() {
  const now = ref(new Date())
  const timer = setInterval(() => {
    now.value = new Date()
  }, 30000)
  onScopeDispose(() => clearInterval(timer))
  const today = computed(() => {
    try {
      return localDay(now.value)
    } catch {
      return null
    }
  })
  return { now, today }
}
