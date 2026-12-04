import { reactive, ref } from 'vue'
import { useNotebookStore } from '../../stores/notebook.js'
import { useWorkspaceStore } from '../../stores/workspace.js'
import { useUiStore } from '../../stores/ui.js'
import { createCommandIntent } from './notebookPresentation.js'

export function useFavorite() {
  const notebook = useNotebookStore()
  const workspace = useWorkspaceStore()
  const ui = useUiStore()
  const pending = reactive(new Set())
  const error = ref('')
  const intents = new Map()

  async function setFavorite(id, value) {
    if (pending.has(id)) return
    if (!intents.has(id)) intents.set(id, createCommandIntent())
    const commandId = intents.get(id)(value)
    const epoch = workspace.importEpoch
    pending.add(id)
    error.value = ''
    try {
      const result = await notebook.setFavorite(id, value, commandId)
      if (epoch !== workspace.importEpoch) return
      if (result.ok) {
        intents.delete(id)
        ui.notify({
          level: 'success',
          message: value ? '已收藏' : '已取消收藏',
        })
      } else error.value = result.error.message
    } catch {
      error.value = '收藏未更新，请重试。'
    } finally {
      pending.delete(id)
    }
  }
  return { pending, error, setFavorite }
}
