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
useWorkspaceStore(pinia).initialize()
installRouterGuards(router)
app.use(router).mount('#app')
