<script setup>
import { computed, onUnmounted, ref } from 'vue'
import ScoreBoard from './components/ScoreBoard.vue'
import {
  DIFFICULTIES,
  DIRECTION_MAP,
  countRemainingTiles,
  findHint,
  generatePuzzle,
  isRayClear,
} from './puzzle.js'

// All state is strictly in-memory — nothing is read from or written to localStorage.
const playerName = ref('')
const selectedDifficultyId = ref('easy')
const grid = ref([])
const score = ref(0)
const moves = ref(0)
const streak = ref(0)
const elapsedSeconds = ref(0)
const status = ref('playing') // 'playing' | 'won'
const statusMessage = ref('Tap an arrow with a clear path to the edge.')
const blockedTileId = ref(null)
const exitingTile = ref(null) // { id, dir }
const hintCoords = ref(null)

const scoreboard = ref([])
const latestEntryId = ref(null)
let nextScoreId = 1
let timerHandle = null
let blockedTimeout = null
let exitTimeout = null

const currentDifficulty = computed(
  () => DIFFICULTIES.find((d) => d.id === selectedDifficultyId.value) ?? DIFFICULTIES[0]
)

const remainingTiles = computed(() => countRemainingTiles(grid.value))

const rankedScoreboard = computed(() =>
  [...scoreboard.value].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (a.seconds !== b.seconds) return a.seconds - b.seconds
    return a.moves - b.moves
  })
)

const displayName = computed(() => playerName.value.trim() || 'Anonymous')

function stopTimer() {
  if (timerHandle !== null) {
    clearInterval(timerHandle)
    timerHandle = null
  }
}

function startTimer() {
  stopTimer()
  timerHandle = setInterval(() => {
    elapsedSeconds.value += 1
  }, 1000)
}

function startNewPuzzle(difficultyId = selectedDifficultyId.value) {
  selectedDifficultyId.value = difficultyId
  const diff = currentDifficulty.value

  clearTimeout(blockedTimeout)
  clearTimeout(exitTimeout)
  blockedTileId.value = null
  exitingTile.value = null
  hintCoords.value = null

  grid.value = generatePuzzle(diff.size, diff.fillRatio)
  score.value = 0
  moves.value = 0
  streak.value = 0
  elapsedSeconds.value = 0
  status.value = 'playing'
  statusMessage.value = 'Tap an arrow with a clear path to the edge.'
  startTimer()
}

function handleTileClick(row, col) {
  if (status.value !== 'playing') return
  const tile = grid.value[row]?.[col]
  if (!tile) return
  if (exitingTile.value?.id === tile.id) return

  hintCoords.value = null
  moves.value += 1

  if (isRayClear(grid.value, row, col, tile.dir)) {
    streak.value += 1
    const pointsEarned = 10 + Math.min(streak.value, 10) * 2
    score.value += pointsEarned
    exitingTile.value = { id: tile.id, dir: tile.dir }
    statusMessage.value = `Cleared arrow (+${pointsEarned} pts${streak.value > 1 ? `, ${streak.value}× streak` : ''}).`

    clearTimeout(exitTimeout)
    exitTimeout = setTimeout(() => {
      grid.value[row][col] = null
      exitingTile.value = null

      if (countRemainingTiles(grid.value) === 0) {
        completePuzzle()
      }
    }, 150)
  } else {
    streak.value = 0
    score.value = Math.max(0, score.value - 5)
    blockedTileId.value = tile.id
    statusMessage.value = 'Blocked! Clear the arrow in front of it first (-5 pts).'

    clearTimeout(blockedTimeout)
    blockedTimeout = setTimeout(() => {
      blockedTileId.value = null
    }, 320)
  }
}

function completePuzzle() {
  stopTimer()
  status.value = 'won'

  const diff = currentDifficulty.value
  const speedBonus = Math.max(0, 60 - elapsedSeconds.value) * 2
  const totalBonus = diff.baseBonus + speedBonus
  score.value += totalBonus

  const entry = {
    id: nextScoreId++,
    name: displayName.value,
    difficultyId: diff.id,
    difficultyLabel: diff.label,
    moves: moves.value,
    seconds: elapsedSeconds.value,
    score: score.value,
  }
  scoreboard.value.push(entry)
  latestEntryId.value = entry.id
  statusMessage.value = `Board cleared! +${totalBonus} bonus — ${entry.score} pts recorded for ${entry.name}.`
}

function useHint() {
  if (status.value !== 'playing') return
  const hint = findHint(grid.value)
  if (!hint) return
  hintCoords.value = hint
  score.value = Math.max(0, score.value - 10)
  statusMessage.value = `Hint highlighted at row ${hint.row + 1}, column ${hint.col + 1} (-10 pts).`
}

function clearScoreboard() {
  scoreboard.value = []
  latestEntryId.value = null
}

function resetAll() {
  playerName.value = ''
  clearScoreboard()
  startNewPuzzle('easy')
  statusMessage.value = 'Session reset. All scores and player name cleared.'
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

function isHintTile(r, c) {
  return hintCoords.value?.row === r && hintCoords.value?.col === c
}

onUnmounted(() => {
  stopTimer()
  clearTimeout(blockedTimeout)
  clearTimeout(exitTimeout)
})

startNewPuzzle('easy')
</script>

<template>
  <div class="page">
    <header class="hero">
      <div>
        <p class="eyebrow">Vue 3 Demo</p>
        <h1>Arrow Puzzle</h1>
        <p class="subtitle">
          Clear every arrow off the board. An arrow can only fly out if nothing blocks its path.
        </p>
      </div>
      <button type="button" class="btn btn-danger-outline" @click="resetAll">
        Reset Everything
      </button>
    </header>

    <main class="layout">
      <section class="card game-panel" aria-label="Arrow puzzle game">
        <form class="player-bar" @submit.prevent>
          <div class="field">
            <label for="player-name">Player Name</label>
            <input
              id="player-name"
              v-model="playerName"
              type="text"
              maxlength="24"
              autocomplete="off"
              placeholder="Enter your name..."
            />
          </div>

          <div class="field">
            <span class="field-label" id="difficulty-label">Difficulty</span>
            <div class="segmented" role="group" aria-labelledby="difficulty-label">
              <button
                v-for="diff in DIFFICULTIES"
                :key="diff.id"
                type="button"
                class="seg-btn"
                :class="{ active: selectedDifficultyId === diff.id }"
                :aria-pressed="selectedDifficultyId === diff.id"
                @click="startNewPuzzle(diff.id)"
              >
                {{ diff.label }}
              </button>
            </div>
          </div>
        </form>

        <div class="hud" aria-label="Game statistics">
          <div class="stat">
            <span class="stat-label">Score</span>
            <span class="stat-value">{{ score }}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Moves</span>
            <span class="stat-value">{{ moves }}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Left</span>
            <span class="stat-value">{{ remainingTiles }}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Time</span>
            <span class="stat-value">{{ formatTime(elapsedSeconds) }}</span>
          </div>
        </div>

        <div class="board-stage">
          <div
            class="board"
            :style="{ '--grid-size': currentDifficulty.size }"
            role="grid"
            :aria-label="`${currentDifficulty.size} by ${currentDifficulty.size} arrow puzzle board`"
          >
            <template v-for="(row, rIndex) in grid" :key="rIndex">
              <div
                v-for="(tile, cIndex) in row"
                :key="`${rIndex}-${cIndex}`"
                class="cell"
                role="gridcell"
              >
                <button
                  v-if="tile"
                  type="button"
                  class="arrow-tile"
                  :class="[
                    `dir-${tile.dir}`,
                    {
                      'is-blocked': blockedTileId === tile.id,
                      'is-hint': isHintTile(rIndex, cIndex),
                      'is-exiting': exitingTile?.id === tile.id,
                    },
                  ]"
                  :aria-label="`Row ${rIndex + 1}, Column ${cIndex + 1}, arrow pointing ${DIRECTION_MAP[tile.dir].label}`"
                  @click="handleTileClick(rIndex, cIndex)"
                >
                  <span class="arrow-glyph" aria-hidden="true">
                    {{ DIRECTION_MAP[tile.dir].symbol }}
                  </span>
                </button>
              </div>
            </template>
          </div>

          <div v-if="status === 'won'" class="win-banner" role="status">
            <h2>Puzzle Cleared!</h2>
            <p>
              <strong>{{ displayName }}</strong> scored <strong>{{ score }}</strong> points in
              <strong>{{ moves }}</strong> moves ({{ formatTime(elapsedSeconds) }}).
            </p>
            <button type="button" class="btn btn-primary" @click="startNewPuzzle()">
              Play Next Puzzle
            </button>
          </div>
        </div>

        <div class="controls">
          <p class="status-text" role="status" aria-live="polite">
            {{ statusMessage }}
          </p>
          <div class="action-buttons">
            <button
              type="button"
              class="btn btn-ghost"
              :disabled="status !== 'playing'"
              @click="useHint"
            >
              Hint (-10)
            </button>
            <button type="button" class="btn btn-secondary" @click="startNewPuzzle()">
              New Puzzle
            </button>
          </div>
        </div>
      </section>

      <ScoreBoard
        :entries="rankedScoreboard"
        :latest-entry-id="latestEntryId"
        @clear="clearScoreboard"
      />
    </main>
  </div>
</template>
