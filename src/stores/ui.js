// Owner A. UI state only.
import { defineStore } from 'pinia'
export const useUiStore = defineStore('ui', {
  state: () => ({ dialog: null, toasts: [], navOpen: false }),
  actions: {
    notify(input) {
      this.toasts.push({ ...input, id: crypto.randomUUID() })
    },
    openDialog(name, payload) {
      this.dialog = { name, payload }
    },
    closeDialog() {
      this.dialog = null
    },
  },
})
