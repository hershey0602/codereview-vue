import { onBeforeUnmount, onMounted } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
export function useDirtyGuard(isDirty) {
  const beforeUnload = (event) => {
    if (isDirty()) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  const confirmLeave = () =>
    !isDirty() || window.confirm('尚有未保存的内容，确认离开？')
  onMounted(() => window.addEventListener('beforeunload', beforeUnload))
  onBeforeUnmount(() =>
    window.removeEventListener('beforeunload', beforeUnload),
  )
  onBeforeRouteLeave(confirmLeave)
  return { confirmLeave }
}
