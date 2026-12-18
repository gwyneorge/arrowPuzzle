import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  DIFFICULTIES,
  findHintArrow,
  generatePolylinePuzzle,
  isArrowClear,
  type DifficultyConfig,
  type DifficultyId,
  type Direction,
  type PolylineArrow,
} from '@/composables/useArrowGenerator'
import { useGameTimer } from '@/composables/useGameTimer'
import { isReducedMotionPreferred } from '@/MediaQuery'
import { applyTheme, type ThemeName } from '@/theme/theme-service'

export interface ScoreEntry {
  id: number
  name: string
  difficultyId: DifficultyId
  difficultyLabel: string
  moves: number
  seconds: number
  score: number
}

export interface ExitingArrowState {
  id: number
  dir: Direction
  durationMs: number
}

export type GameStatus = 'playing' | 'won'

const CELL_SIZE_UNITS = 44
const BOARD_PADDING_UNITS = 24

function estimateSnakeExitDurationMs(
  arrow: PolylineArrow,
  rows: number,
  cols: number,
): number {
  const head = arrow.cells[arrow.cells.length - 1]
  if (!head) return 380

  let cellsToEdge = 0
  if (arrow.headDir === 'right') cellsToEdge = cols - 1 - head.col
  else if (arrow.headDir === 'left') cellsToEdge = head.col
  else if (arrow.headDir === 'down') cellsToEdge = rows - 1 - head.row
  else cellsToEdge = head.row

  const bodyUnits = Math.max(1, arrow.cells.length - 1) * CELL_SIZE_UNITS
  const edgeUnits = cellsToEdge * CELL_SIZE_UNITS + BOARD_PADDING_UNITS + CELL_SIZE_UNITS
  const travelUnits = bodyUnits + edgeUnits
  return Math.round(Math.min(620, Math.max(320, travelUnits * 0.9)))
}

export const useGameStore = defineStore('game', () => {
  // Strictly in-memory state — zero browser persistence (no localStorage, sessionStorage, indexedDB, or cookies).
  const playerName = ref<string>('')
  const selectedDifficultyId = ref<DifficultyId>('easy')
  const arrows = ref<PolylineArrow[]>([])
  const score = ref<number>(0)
  const moves = ref<number>(0)
  const streak = ref<number>(0)
  const status = ref<GameStatus>('playing')
  const statusMessage = ref<string>('Tap an arrow with a clear path to the edge.')
  const blockedArrowId = ref<number | null>(null)
  const exitingArrows = ref<ExitingArrowState[]>([])
  const hintArrowId = ref<number | null>(null)

  const scoreboard = ref<ScoreEntry[]>([])
  const latestEntryId = ref<number | null>(null)
  const theme = ref<ThemeName>('light')

  const timer = useGameTimer()

  let nextScoreId = 1
  let blockedTimeout: ReturnType<typeof setTimeout> | null = null
  const exitTimeouts = new Map<number, ReturnType<typeof setTimeout>>()

  const currentDifficulty = computed<DifficultyConfig>(() => {
    const found = DIFFICULTIES.find((d) => d.id === selectedDifficultyId.value)
    return found ?? DIFFICULTIES[0]!
  })

  const exitingArrowMap = computed<Map<number, ExitingArrowState>>(() => {
    const map = new Map<number, ExitingArrowState>()
    for (const item of exitingArrows.value) {
      map.set(item.id, item)
    }
    return map
  })

  const activeArrows = computed<PolylineArrow[]>(() =>
    arrows.value.filter((arrow) => !exitingArrowMap.value.has(arrow.id)),
  )

  const remainingArrows = computed<number>(() => activeArrows.value.length)

  const displayName = computed<string>(() => playerName.value.trim() || 'Anonymous')

  const rankedScoreboard = computed<ScoreEntry[]>(() =>
    [...scoreboard.value].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (a.seconds !== b.seconds) return a.seconds - b.seconds
      return a.moves - b.moves
    }),
  )

  function clearPendingTimers(): void {
    if (blockedTimeout !== null) {
      clearTimeout(blockedTimeout)
      blockedTimeout = null
    }
    for (const handle of exitTimeouts.values()) {
      clearTimeout(handle)
    }
    exitTimeouts.clear()
  }

  async function setTheme(nextTheme: ThemeName): Promise<void> {
    theme.value = await applyTheme(nextTheme)
  }

  async function toggleTheme(): Promise<void> {
    const next: ThemeName = theme.value === 'light' ? 'dark' : 'light'
    await setTheme(next)
  }

  function startNewPuzzle(difficultyId: DifficultyId = selectedDifficultyId.value): void {
    selectedDifficultyId.value = difficultyId
    const diff = currentDifficulty.value

    clearPendingTimers()
    blockedArrowId.value = null
    exitingArrows.value = []
    hintArrowId.value = null

    arrows.value = generatePolylinePuzzle(diff.rows, diff.cols, {
      minArrowLength: diff.minArrowLength,
      maxArrowLength: diff.maxArrowLength,
    })

    score.value = 0
    moves.value = 0
    streak.value = 0
    status.value = 'playing'
    statusMessage.value = 'Tap an arrow with a clear path to the edge.'

    timer.reset()
    timer.start()
  }

  function completePuzzle(): void {
    if (status.value === 'won') return
    timer.stop()
    status.value = 'won'

    const diff = currentDifficulty.value
    const speedBonus = Math.max(0, diff.parSeconds - timer.elapsedSeconds.value) * 2
    const totalBonus = diff.baseBonus + speedBonus
    score.value += totalBonus

    const entry: ScoreEntry = {
      id: nextScoreId++,
      name: displayName.value,
      difficultyId: diff.id,
      difficultyLabel: diff.label,
      moves: moves.value,
      seconds: timer.elapsedSeconds.value,
      score: score.value,
    }

    scoreboard.value.push(entry)
    latestEntryId.value = entry.id
    statusMessage.value = `Board cleared! +${totalBonus} bonus — ${entry.score} pts recorded for ${entry.name}.`
  }

  function attemptArrowEscape(arrowId: number): void {
    if (status.value !== 'playing') return
    if (exitingArrowMap.value.has(arrowId)) return

    const arrow = activeArrows.value.find((item) => item.id === arrowId)
    if (!arrow) return

    hintArrowId.value = null
    moves.value += 1

    const diff = currentDifficulty.value
    const clear = isArrowClear(arrow, activeArrows.value, diff.rows, diff.cols)

    if (clear) {
      streak.value += 1
      const pointsEarned = 10 + Math.min(streak.value, 10) * 2
      score.value += pointsEarned
      const durationMs = estimateSnakeExitDurationMs(arrow, diff.rows, diff.cols)
      exitingArrows.value = [...exitingArrows.value, { id: arrow.id, dir: arrow.headDir, durationMs }]
      statusMessage.value = `Cleared arrow #${arrow.id} (+${pointsEarned} pts${streak.value > 1 ? `, ${streak.value}× streak` : ''}).`

      // Stop the clock as soon as the final arrow begins gliding out
      if (activeArrows.value.length === 0) {
        timer.stop()
      }

      const finishExit = (): void => {
        exitTimeouts.delete(arrow.id)
        arrows.value = arrows.value.filter((item) => item.id !== arrow.id)
        exitingArrows.value = exitingArrows.value.filter((item) => item.id !== arrow.id)
        if (arrows.value.length === 0) {
          completePuzzle()
        }
      }

      if (isReducedMotionPreferred()) {
        finishExit()
      } else {
        const handle = setTimeout(finishExit, durationMs)
        exitTimeouts.set(arrow.id, handle)
      }
    } else {
      streak.value = 0
      score.value = Math.max(0, score.value - 5)
      blockedArrowId.value = arrow.id
      statusMessage.value = `Arrow #${arrow.id} is blocked! Clear the arrow in front of it first (-5 pts).`

      if (blockedTimeout !== null) {
        clearTimeout(blockedTimeout)
      }
      blockedTimeout = setTimeout(() => {
        blockedArrowId.value = null
        blockedTimeout = null
      }, 340)
    }
  }

  function requestHint(): void {
    if (status.value !== 'playing') return
    const diff = currentDifficulty.value
    const hint = findHintArrow(activeArrows.value, diff.rows, diff.cols)
    if (!hint) return

    hintArrowId.value = hint.id
    score.value = Math.max(0, score.value - 10)
    statusMessage.value = `Hint: Arrow #${hint.id} pointing ${hint.headDir} is free to escape (-10 pts).`
  }

  function clearScoreboard(): void {
    scoreboard.value = []
    latestEntryId.value = null
    statusMessage.value = 'Scoreboard cleared.'
  }

  function resetEverything(): void {
    playerName.value = ''
    scoreboard.value = []
    latestEntryId.value = null
    startNewPuzzle('easy')
    statusMessage.value = 'Session reset. Player name, scoreboard, and puzzle cleared.'
  }

  function dispose(): void {
    timer.stop()
    clearPendingTimers()
  }

  return {
    playerName,
    selectedDifficultyId,
    arrows,
    score,
    moves,
    streak,
    elapsedSeconds: timer.elapsedSeconds,
    status,
    statusMessage,
    blockedArrowId,
    exitingArrows,
    exitingArrowMap,
    hintArrowId,
    scoreboard,
    latestEntryId,
    theme,
    currentDifficulty,
    remainingArrows,
    displayName,
    rankedScoreboard,
    setTheme,
    toggleTheme,
    startNewPuzzle,
    attemptArrowEscape,
    requestHint,
    clearScoreboard,
    resetEverything,
    dispose,
  }
})
