<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { DIRECTION_VECTORS, type GridCell, type PolylineArrow } from '@/composables/useArrowGenerator'
import { formatTime } from '@/composables/useGameTimer'
import { useGameStore } from '@/store'

const BaseButton = defineAsyncComponent(() => import('@/components/library/BaseButton.vue'))

const store = useGameStore()

const CELL_SIZE = 44
const BOARD_PADDING = 24
const CORNER_RADIUS = CELL_SIZE * 0.3
const HEAD_BACKSET = CELL_SIZE * 0.14
const STROKE_WIDTH = CELL_SIZE * 0.25
// Exact arc-length factor for a symmetric 90° quadratic Bezier corner with leg r:
// r * (1 + asinh(1) / sqrt(2))
const QUAD_CORNER_LENGTH_FACTOR = 1 + Math.asinh(1) / Math.SQRT2

interface Point {
  x: number
  y: number
}

interface PolylineGeometry {
  pathData: string
  bodyLength: number
  adjustedLast: Point
}

interface RenderedArrow {
  arrow: PolylineArrow
  isExiting: boolean
  activePathData: string
  headTransform: string
  ariaLabel: string
  snakeStyle?: Record<string, string>
}

const rows = computed(() => store.currentDifficulty.rows)
const cols = computed(() => store.currentDifficulty.cols)

const svgWidth = computed(() => cols.value * CELL_SIZE + BOARD_PADDING * 2)
const svgHeight = computed(() => rows.value * CELL_SIZE + BOARD_PADDING * 2)

const gridDots = computed<Point[]>(() => {
  const dots: Point[] = []
  for (let r = 0; r < rows.value; r++) {
    for (let c = 0; c < cols.value; c++) {
      dots.push(cellToPoint({ row: r, col: c }))
    }
  }
  return dots
})

function cellToPoint(cell: GridCell): Point {
  return {
    x: BOARD_PADDING + cell.col * CELL_SIZE + CELL_SIZE / 2,
    y: BOARD_PADDING + cell.row * CELL_SIZE + CELL_SIZE / 2,
  }
}

/**
 * Builds a smooth orthogonal SVG path with rounded quadratic corners at 90° bends,
 * returning both the SVG path string and its exact analytical arc length so the
 * snake-glide stroke-dasharray matches the arrowhead tip to sub-pixel precision.
 */
function buildRoundedPolylineGeometry(cells: readonly GridCell[]): PolylineGeometry {
  if (cells.length < 2) {
    return { pathData: '', bodyLength: 0, adjustedLast: { x: 0, y: 0 } }
  }

  const points = cells.map(cellToPoint)
  const first = points[0]
  const last = points[points.length - 1]
  const prevLast = points[points.length - 2]
  if (!first || !last || !prevLast) {
    return { pathData: '', bodyLength: 0, adjustedLast: { x: 0, y: 0 } }
  }

  const endDx = last.x - prevLast.x
  const endDy = last.y - prevLast.y
  const endLen = Math.hypot(endDx, endDy) || 1
  const adjustedLast: Point = {
    x: last.x - (endDx / endLen) * HEAD_BACKSET,
    y: last.y - (endDy / endLen) * HEAD_BACKSET,
  }

  const adjustedPoints: Point[] = [...points.slice(0, -1), adjustedLast]
  const commands: string[] = [`M ${first.x} ${first.y}`]
  let totalLength = 0
  let cursorX = first.x
  let cursorY = first.y

  for (let i = 1; i < adjustedPoints.length - 1; i++) {
    const prev = adjustedPoints[i - 1]
    const curr = adjustedPoints[i]
    const next = adjustedPoints[i + 1]
    if (!prev || !curr || !next) continue

    const v1x = curr.x - prev.x
    const v1y = curr.y - prev.y
    const v2x = next.x - curr.x
    const v2y = next.y - curr.y
    const len1 = Math.hypot(v1x, v1y)
    const len2 = Math.hypot(v2x, v2y)

    const cross = v1x * v2y - v1y * v2x
    if (Math.abs(cross) < 0.001 || len1 === 0 || len2 === 0) {
      totalLength += Math.hypot(curr.x - cursorX, curr.y - cursorY)
      commands.push(`L ${curr.x} ${curr.y}`)
      cursorX = curr.x
      cursorY = curr.y
      continue
    }

    const r = Math.min(CORNER_RADIUS, len1 / 2, len2 / 2)
    const beforeX = curr.x - (v1x / len1) * r
    const beforeY = curr.y - (v1y / len1) * r
    const afterX = curr.x + (v2x / len2) * r
    const afterY = curr.y + (v2y / len2) * r

    totalLength += Math.hypot(beforeX - cursorX, beforeY - cursorY)
    totalLength += r * QUAD_CORNER_LENGTH_FACTOR
    commands.push(`L ${beforeX} ${beforeY} Q ${curr.x} ${curr.y} ${afterX} ${afterY}`)
    cursorX = afterX
    cursorY = afterY
  }

  totalLength += Math.hypot(adjustedLast.x - cursorX, adjustedLast.y - cursorY)
  commands.push(`L ${adjustedLast.x} ${adjustedLast.y}`)

  return {
    pathData: commands.join(' '),
    bodyLength: totalLength,
    adjustedLast,
  }
}

const renderedArrows = computed<RenderedArrow[]>(() =>
  store.arrows.map((arrow) => {
    const headCell = arrow.cells[arrow.cells.length - 1]
    const headPoint = headCell ? cellToPoint(headCell) : { x: 0, y: 0 }
    const vec = DIRECTION_VECTORS[arrow.headDir]
    const geometry = buildRoundedPolylineGeometry(arrow.cells)
    const exitingState = store.exitingArrowMap.get(arrow.id)

    let activePathData = geometry.pathData
    let snakeStyle: Record<string, string> | undefined

    if (exitingState) {
      const margin = CELL_SIZE
      let distToEdge = margin
      if (arrow.headDir === 'right') distToEdge = svgWidth.value - headPoint.x + margin
      else if (arrow.headDir === 'left') distToEdge = headPoint.x + margin
      else if (arrow.headDir === 'down') distToEdge = svgHeight.value - headPoint.y + margin
      else distToEdge = headPoint.y + margin

      // Travel far enough that the tail completely clears the board edge
      const travelDist = distToEdge + geometry.bodyLength + margin
      const exitX = geometry.adjustedLast.x + vec.dc * travelDist
      const exitY = geometry.adjustedLast.y + vec.dr * travelDist
      activePathData = `${geometry.pathData} L ${exitX} ${exitY}`

      const totalExitLength = geometry.bodyLength + travelDist + 100
      const tx = vec.dc * travelDist
      const ty = vec.dr * travelDist

      snakeStyle = {
        '--snake-body-len': `${geometry.bodyLength.toFixed(2)}px`,
        '--snake-total-len': `${totalExitLength.toFixed(2)}px`,
        '--snake-travel': `${travelDist.toFixed(2)}px`,
        '--snake-tx': `${tx.toFixed(2)}px`,
        '--snake-ty': `${ty.toFixed(2)}px`,
        '--snake-duration': `${exitingState.durationMs}ms`,
      }
    }

    return {
      arrow,
      isExiting: Boolean(exitingState),
      activePathData,
      headTransform: `translate(${headPoint.x}, ${headPoint.y}) rotate(${vec.angleDeg})`,
      ariaLabel: `Arrow #${arrow.id} pointing ${arrow.headDir}, ${arrow.cells.length} cells`,
      snakeStyle,
    }
  }),
)

function getArrowClasses(item: RenderedArrow): Record<string, boolean> {
  return {
    'is-hint': store.hintArrowId === item.arrow.id,
    'is-blocked': store.blockedArrowId === item.arrow.id,
    'is-exiting': item.isExiting,
  }
}

function handleArrowActivate(arrowId: number): void {
  store.attemptArrowEscape(arrowId)
}
</script>

<template>
  <div
    class="relative flex items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--board-bg)] p-3 sm:p-5 overflow-hidden"
    style="box-shadow: var(--board-shadow)"
  >
    <svg
      :viewBox="`0 0 ${svgWidth} ${svgHeight}`"
      class="block w-full h-auto max-h-[68vh] select-none overflow-hidden"
      role="group"
      :aria-label="`${rows} by ${cols} arrow escape puzzle board with ${store.remainingArrows} arrows remaining`"
    >
      <!-- Subtle cell grid dots -->
      <g aria-hidden="true">
        <circle
          v-for="(dot, index) in gridDots"
          :key="index"
          :cx="dot.x"
          :cy="dot.y"
          r="2.2"
          fill="var(--grid-dot)"
        />
      </g>

      <!-- Multi-cell polyline arrows -->
      <g
        v-for="item in renderedArrows"
        :key="item.arrow.id"
        class="arrow-entity"
        :class="getArrowClasses(item)"
        :style="item.snakeStyle"
        :tabindex="item.isExiting ? -1 : 0"
        role="button"
        :aria-label="item.ariaLabel"
        @click="handleArrowActivate(item.arrow.id)"
        @keydown.enter.prevent="handleArrowActivate(item.arrow.id)"
        @keydown.space.prevent="handleArrowActivate(item.arrow.id)"
      >
        <!-- Keyboard focus halo -->
        <path
          v-if="!item.isExiting"
          :d="item.activePathData"
          fill="none"
          stroke="var(--accent)"
          :stroke-width="STROKE_WIDTH + 10"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="arrow-focus-ring opacity-0 pointer-events-none"
        />

        <!-- Blocked halo -->
        <path
          v-if="!item.isExiting"
          :d="item.activePathData"
          fill="none"
          stroke="var(--danger)"
          :stroke-width="STROKE_WIDTH + 9"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="arrow-blocked-halo opacity-0 pointer-events-none"
        />

        <!-- Arrow body polyline (glides around its own bends like a snake when exiting) -->
        <path
          class="arrow-body-path"
          :d="item.activePathData"
          fill="none"
          :stroke="item.arrow.color"
          :stroke-width="STROKE_WIDTH"
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        <!-- Directional arrowhead at head cell (tracks the leading tip smoothly) -->
        <g class="arrow-head-glide">
          <polygon
            points="14,0 -6,-10 -3,0 -6,10"
            :fill="item.arrow.color"
            :stroke="item.arrow.color"
            stroke-width="2"
            stroke-linejoin="round"
            :transform="item.headTransform"
          />
        </g>

        <!-- Wide invisible hit target for easy touch/mouse clicks -->
        <path
          v-if="!item.isExiting"
          :d="item.activePathData"
          fill="none"
          stroke="transparent"
          :stroke-width="CELL_SIZE * 0.68"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </g>
    </svg>

    <!-- Win Banner Overlay -->
    <div
      v-if="store.status === 'won'"
      role="status"
      class="absolute inset-3 sm:inset-5 rounded-xl flex flex-col items-center justify-center text-center gap-3 p-6 backdrop-blur-sm border border-[var(--border-subtle)]"
      style="background-color: var(--overlay-bg)"
    >
      <span
        class="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider"
        style="background-color: var(--success-soft); color: var(--success)"
      >
        Puzzle Cleared
      </span>
      <h2 class="m-0 text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
        Nice Escape, {{ store.displayName }}!
      </h2>
      <p class="m-0 text-sm sm:text-base text-[var(--text-secondary)] max-w-md">
        Scored <strong class="text-[var(--text-primary)]">{{ store.score }}</strong> points in
        <strong class="text-[var(--text-primary)]">{{ store.moves }}</strong> moves ({{
          formatTime(store.elapsedSeconds)
        }}).
      </p>
      <BaseButton variant="primary" @click="store.startNewPuzzle()">
        Play Next Puzzle
      </BaseButton>
    </div>
  </div>
</template>
