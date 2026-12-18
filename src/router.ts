import { defineAsyncComponent } from 'vue'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const AsyncGamePage = defineAsyncComponent(() => import('@/pages/GamePage.vue'))

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'game',
    component: AsyncGamePage,
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
