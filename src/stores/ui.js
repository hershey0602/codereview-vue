// Owner A. UI state only.
import { defineStore } from 'pinia'
export const useUiStore = defineStore('ui', {
  state: () => ({ dialog: null, toasts: [], navOpen: false }),
  actions: {
    notify(input) {
      const existing = this.toasts.find(
        (toast) =>
          toast.message === input.message && toast.level === input.level,
      )
      if (existing) return
      const id = crypto.randomUUID()
      this.toasts.push({ ...input, id })
      if (input.level !== 'error')
        setTimeout(() => {
          this.toasts = this.toasts.filter((toast) => toast.id !== id)
        }, 3000)
    },
    openDialog(name, payload) {
      this.dialog = { name, payload }
    },
    closeDialog() {
      this.dialog = null
    },
  },
})
