<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterView } from 'vue-router'
import { useGameStore } from '@/store'

const store = useGameStore()

onMounted(() => {
  void store.setTheme(store.theme)
})
</script>

<template>
  <div class="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
    <RouterView />
  </div>
</template>
