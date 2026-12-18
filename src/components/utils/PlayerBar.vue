<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { DIFFICULTIES, type DifficultyId } from '@/composables/useArrowGenerator'
import { useGameStore } from '@/store'
import type { SegmentedOption } from '@/components/library/SegmentedControl.vue'

const SegmentedControl = defineAsyncComponent(
  () => import('@/components/library/SegmentedControl.vue'),
)

const store = useGameStore()

const difficultyOptions = computed<SegmentedOption[]>(() =>
  DIFFICULTIES.map((diff) => ({
    value: diff.id,
    label: diff.label,
  })),
)

function handleDifficultyChange(value: string): void {
  const valid = DIFFICULTIES.find((d) => d.id === value)
  if (valid) {
    store.startNewPuzzle(valid.id as DifficultyId)
  }
}
</script>

<template>
  <form
    class="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] gap-3.5 items-end"
    @submit.prevent
  >
    <div class="flex flex-col gap-1.5">
      <label
        for="player-name"
        class="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
      >
        Player Name
      </label>
      <input
        id="player-name"
        v-model="store.playerName"
        type="text"
        maxlength="24"
        autocomplete="off"
        placeholder="Enter your name (defaults to Anonymous)..."
        class="w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[var(--accent)] focus-visible:ring-3 focus-visible:ring-[var(--accent-soft)]"
      />
    </div>

    <div class="flex flex-col gap-1.5">
      <span
        id="difficulty-selector-label"
        class="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
      >
        Difficulty
      </span>
      <SegmentedControl
        :options="difficultyOptions"
        :model-value="store.selectedDifficultyId"
        aria-labelledby="difficulty-selector-label"
        @update:model-value="handleDifficultyChange"
      />
    </div>
  </form>
</template>
