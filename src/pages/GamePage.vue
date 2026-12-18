<script setup lang="ts">
import { defineAsyncComponent, onMounted, onUnmounted } from 'vue'
import { useMediaQuery } from '@/MediaQuery'
import { useGameStore } from '@/store'

const BaseButton = defineAsyncComponent(() => import('@/components/library/BaseButton.vue'))
const PlayerBar = defineAsyncComponent(() => import('@/components/utils/PlayerBar.vue'))
const GameHud = defineAsyncComponent(() => import('@/components/utils/GameHud.vue'))
const ArrowBoard = defineAsyncComponent(() => import('@/components/utils/ArrowBoard.vue'))
const ScoreBoard = defineAsyncComponent(() => import('@/components/utils/ScoreBoard.vue'))

const store = useGameStore()
const { isMobile } = useMediaQuery()

onMounted(() => {
  if (store.arrows.length === 0 && store.status === 'playing') {
    store.startNewPuzzle(store.selectedDifficultyId)
  }
})

onUnmounted(() => {
  store.dispose()
})
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
    <header class="flex flex-wrap items-start justify-between gap-4 mb-6">
      <div>
        <p class="m-0 mb-1 text-xs font-bold uppercase tracking-widest text-[var(--accent)]">
          Multi-Cell Polyline Puzzle
        </p>
        <h1 class="m-0 text-2xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Arrow Escape
        </h1>
        <p class="m-0 mt-1.5 text-sm sm:text-base text-[var(--text-secondary)] max-w-xl">
          Slide every arrow off the board. An arrow escapes only when nothing blocks the straight
          path ahead of its tip.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <BaseButton
          variant="ghost"
          :size="isMobile ? 'sm' : 'md'"
          :aria-label="store.theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'"
          @click="store.toggleTheme()"
        >
          <span aria-hidden="true">{{ store.theme === 'light' ? '🌙' : '☀️' }}</span>
          <span>{{ store.theme === 'light' ? 'Dark Theme' : 'Light Theme' }}</span>
        </BaseButton>

        <BaseButton
          variant="danger"
          :size="isMobile ? 'sm' : 'md'"
          @click="store.resetEverything()"
        >
          Reset Everything
        </BaseButton>
      </div>
    </header>

    <main class="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.75fr)] gap-6 items-start">
      <section class="app-surface p-4 sm:p-5 flex flex-col gap-4" aria-label="Arrow escape game">
        <PlayerBar />
        <GameHud />
        <ArrowBoard />

        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p
            role="status"
            aria-live="polite"
            class="m-0 text-sm text-[var(--text-secondary)] flex-1 min-w-[200px]"
          >
            {{ store.statusMessage }}
          </p>

          <div class="flex items-center gap-2">
            <BaseButton
              variant="ghost"
              :disabled="store.status !== 'playing'"
              @click="store.requestHint()"
            >
              Hint (-10)
            </BaseButton>
            <BaseButton variant="secondary" @click="store.startNewPuzzle()">
              New Puzzle
            </BaseButton>
          </div>
        </div>
      </section>

      <ScoreBoard />
    </main>
  </div>
</template>
