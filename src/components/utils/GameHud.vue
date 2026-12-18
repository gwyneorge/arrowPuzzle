<script setup lang="ts">
import { formatTime } from '@/composables/useGameTimer'
import { useGameStore } from '@/store'

const store = useGameStore()
</script>

<template>
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5" aria-label="Game statistics">
    <div class="app-muted-box px-3.5 py-2.5 flex flex-col">
      <span class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Score
      </span>
      <span class="text-xl font-bold tabular-nums text-[var(--text-primary)]">
        {{ store.score }}
      </span>
    </div>

    <div class="app-muted-box px-3.5 py-2.5 flex flex-col">
      <span class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Moves
      </span>
      <span class="text-xl font-bold tabular-nums text-[var(--text-primary)]">
        {{ store.moves }}
      </span>
    </div>

    <div class="app-muted-box px-3.5 py-2.5 flex flex-col">
      <span class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Arrows Left
      </span>
      <span class="text-xl font-bold tabular-nums text-[var(--text-primary)]">
        {{ store.remainingArrows }}
      </span>
    </div>

    <div class="app-muted-box px-3.5 py-2.5 flex flex-col">
      <span class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Time
      </span>
      <span class="text-xl font-bold tabular-nums text-[var(--text-primary)]">
        {{ formatTime(store.elapsedSeconds) }}
      </span>
    </div>
  </div>
</template>
