import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from '@/App.vue'
import router from '@/router'
import { applyTheme } from '@/theme/theme-service'
import '@/theme/style.css'

const app = createApp(App)

app.use(createPinia())
app.use(router)

void applyTheme('light').finally(() => {
  app.mount('#app')
})
