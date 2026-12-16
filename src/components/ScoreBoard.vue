<script setup>
defineProps({
  entries: {
    type: Array,
    required: true,
  },
  latestEntryId: {
    type: Number,
    default: null,
  },
})

defineEmits(['clear'])

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}
</script>

<template>
  <section class="card scoreboard" aria-labelledby="scoreboard-heading">
    <div class="scoreboard-header">
      <div>
        <h2 id="scoreboard-heading">Scoreboard</h2>
        <p class="muted-note">In-memory only — all scores clear on reset or refresh.</p>
      </div>
      <button
        v-if="entries.length > 0"
        type="button"
        class="btn btn-ghost btn-sm"
        @click="$emit('clear')"
      >
        Clear Board
      </button>
    </div>

    <div v-if="entries.length === 0" class="empty-state">
      <p>No scores yet this session.</p>
      <p class="muted-note">Clear a puzzle to record your first run.</p>
    </div>

    <div v-else class="table-wrap">
      <table>
        <caption class="sr-only">
          Session scoreboard ranked by highest score
        </caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Player</th>
            <th scope="col">Difficulty</th>
            <th scope="col" class="num">Moves</th>
            <th scope="col" class="num">Time</th>
            <th scope="col" class="num">Score</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(entry, index) in entries"
            :key="entry.id"
            :class="{ 'is-latest': entry.id === latestEntryId }"
          >
            <td class="num rank-cell">{{ index + 1 }}</td>
            <td class="player-cell">{{ entry.name }}</td>
            <td>
              <span class="badge" :class="`badge-${entry.difficultyId}`">
                {{ entry.difficultyLabel }}
              </span>
            </td>
            <td class="num">{{ entry.moves }}</td>
            <td class="num">{{ formatTime(entry.seconds) }}</td>
            <td class="num score-cell">{{ entry.score }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
