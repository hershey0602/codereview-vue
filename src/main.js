import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router/index.js'
import { installRouterGuards } from './router/guards.js'
import { useWorkspaceStore } from './stores/workspace.js'
import './assets/styles/tokens.css'
import './assets/styles/base.css'
const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
const workspace = useWorkspaceStore(pinia)
const loaded = workspace.initialize()
if (loaded.ok && !workspace.db.settings.initialized) {
  const initialized = workspace.initialize('personal')
  if (!initialized.ok) workspace.initializationError = initialized.error
}
installRouterGuards(router)
app.use(router).mount('#app')
