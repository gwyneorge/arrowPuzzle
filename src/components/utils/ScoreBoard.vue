<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { formatTime } from '@/composables/useGameTimer'
import { useGameStore } from '@/store'
import type { DifficultyId } from '@/composables/useArrowGenerator'

const BaseButton = defineAsyncComponent(() => import('@/components/library/BaseButton.vue'))

const store = useGameStore()

function badgeStyle(difficultyId: DifficultyId): Record<string, string> {
  if (difficultyId === 'easy') {
    return { backgroundColor: 'var(--success-soft)', color: 'var(--success)' }
  }
  if (difficultyId === 'medium') {
    return { backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }
  }
  return { backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }
}
</script>

<template>
  <section class="app-surface p-5" aria-labelledby="scoreboard-heading">
    <div class="flex items-start justify-between gap-3 mb-4">
      <div>
        <h2 id="scoreboard-heading" class="m-0 text-lg font-bold text-[var(--text-primary)]">
          Scoreboard
        </h2>
        <p class="m-0 mt-0.5 text-xs text-[var(--text-muted)]">
          In-memory only — clears on reset or page refresh.
        </p>
      </div>

      <BaseButton
        v-if="store.rankedScoreboard.length > 0"
        variant="ghost"
        size="sm"
        @click="store.clearScoreboard()"
      >
        Clear Board
      </BaseButton>
    </div>

    <div
      v-if="store.rankedScoreboard.length === 0"
      class="rounded-xl border border-dashed border-[var(--border-strong)] px-4 py-10 text-center"
    >
      <p class="m-0 text-sm font-medium text-[var(--text-secondary)]">No scores yet this session.</p>
      <p class="m-0 mt-1 text-xs text-[var(--text-muted)]">
        Clear every arrow on the board to record your first run.
      </p>
    </div>

    <div v-else class="overflow-x-auto">
      <table class="w-full border-collapse text-sm">
        <caption class="sr-only">
          Session scoreboard ranked by highest score, fastest time, and fewest moves
        </caption>
        <thead>
          <tr class="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            <th scope="col" class="py-2 pr-2 text-right font-semibold">#</th>
            <th scope="col" class="py-2 px-2 text-left font-semibold">Player</th>
            <th scope="col" class="py-2 px-2 text-left font-semibold">Board</th>
            <th scope="col" class="py-2 px-2 text-right font-semibold">Moves</th>
            <th scope="col" class="py-2 px-2 text-right font-semibold">Time</th>
            <th scope="col" class="py-2 pl-2 text-right font-semibold">Score</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(entry, index) in store.rankedScoreboard"
            :key="entry.id"
            class="border-b border-[var(--border-subtle)] last:border-b-0 transition-colors"
            :style="
              entry.id === store.latestEntryId
                ? { backgroundColor: 'var(--accent-soft)' }
                : undefined
            "
          >
            <td class="py-2.5 pr-2 text-right tabular-nums font-semibold text-[var(--text-muted)]">
              {{ index + 1 }}
            </td>
            <td class="py-2.5 px-2 font-semibold text-[var(--text-primary)] max-w-[120px] truncate">
              {{ entry.name }}
            </td>
            <td class="py-2.5 px-2">
              <span
                class="inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap"
                :style="badgeStyle(entry.difficultyId)"
              >
                {{ entry.difficultyLabel }}
              </span>
            </td>
            <td class="py-2.5 px-2 text-right tabular-nums text-[var(--text-secondary)]">
              {{ entry.moves }}
            </td>
            <td class="py-2.5 px-2 text-right tabular-nums text-[var(--text-secondary)]">
              {{ formatTime(entry.seconds) }}
            </td>
            <td class="py-2.5 pl-2 text-right tabular-nums font-bold text-[var(--accent)]">
              {{ entry.score }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
