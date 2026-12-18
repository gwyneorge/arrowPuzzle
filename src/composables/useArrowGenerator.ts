export type Direction = 'up' | 'down' | 'left' | 'right'

export interface GridCell {
  row: number
  col: number
}

export interface PolylineArrow {
  id: number
  color: string
  cells: GridCell[]
  headDir: Direction
}

export type DifficultyId = 'easy' | 'medium' | 'hard'

export interface DifficultyConfig {
  id: DifficultyId
  label: string
  shortLabel: string
  rows: number
  cols: number
  baseBonus: number
  parSeconds: number
  minArrowLength: number
  maxArrowLength: number
}

export interface GeneratePuzzleOptions {
  minArrowLength?: number
  maxArrowLength?: number
  random?: () => number
}

export interface DirectionVector {
  key: Direction
  dr: number
  dc: number
  angleDeg: number
}

export const DIRECTION_VECTORS: Readonly<Record<Direction, DirectionVector>> = {
  up: { key: 'up', dr: -1, dc: 0, angleDeg: -90 },
  right: { key: 'right', dr: 0, dc: 1, angleDeg: 0 },
  down: { key: 'down', dr: 1, dc: 0, angleDeg: 90 },
  left: { key: 'left', dr: 0, dc: -1, angleDeg: 180 },
}

const ALL_DIRECTIONS: readonly DirectionVector[] = [
  DIRECTION_VECTORS.up,
  DIRECTION_VECTORS.right,
  DIRECTION_VECTORS.down,
  DIRECTION_VECTORS.left,
]

export const ARROW_PALETTE: readonly string[] = [
  '#d91b7a', // magenta
  '#6b8e23', // olive
  '#0d9488', // teal
  '#2563eb', // royal blue
  '#7c3aed', // purple
  '#ec4899', // pink
  '#e11d48', // coral/red
  '#d97706', // gold
  '#059669', // emerald
  '#0891b2', // cyan
  '#ea580c', // orange
  '#4f46e5', // indigo
]

export const DIFFICULTIES: readonly DifficultyConfig[] = [
  {
    id: 'easy',
    label: 'Easy (6×6)',
    shortLabel: 'Easy',
    rows: 6,
    cols: 6,
    baseBonus: 100,
    parSeconds: 60,
    minArrowLength: 2,
    maxArrowLength: 6,
  },
  {
    id: 'medium',
    label: 'Medium (9×9)',
    shortLabel: 'Medium',
    rows: 9,
    cols: 9,
    baseBonus: 220,
    parSeconds: 120,
    minArrowLength: 2,
    maxArrowLength: 9,
  },
  {
    id: 'hard',
    label: 'Hard (12×15)',
    shortLabel: 'Hard',
    rows: 12,
    cols: 15,
    baseBonus: 400,
    parSeconds: 240,
    minArrowLength: 3,
    maxArrowLength: 12,
  },
]

function cellKey(row: number, col: number): string {
  return `${row},${col}`
}

/**
 * Computes the head direction from the final segment (cells[n-2] -> cells[n-1]).
 */
export function computeHeadDir(cells: readonly GridCell[]): Direction {
  const n = cells.length
  if (n < 2) {
    throw new Error('A polyline arrow must have at least 2 cells.')
  }
  const prev = cells[n - 2]
  const head = cells[n - 1]
  if (!prev || !head) {
    throw new Error('Invalid polyline arrow cells.')
  }

  const dr = head.row - prev.row
  const dc = head.col - prev.col

  if (dr === -1 && dc === 0) return 'up'
  if (dr === 1 && dc === 0) return 'down'
  if (dr === 0 && dc === -1) return 'left'
  if (dr === 0 && dc === 1) return 'right'

  throw new Error(`Final segment is not orthogonal: (${prev.row},${prev.col}) -> (${head.row},${head.col})`)
}

/**
 * Returns true if the straight ray from the arrow's head cell in `headDir`
 * reaches the board boundary without intersecting any other remaining arrow.
 */
export function isArrowClear(
  arrow: PolylineArrow,
  arrows: readonly PolylineArrow[],
  rows: number,
  cols: number,
): boolean {
  const head = arrow.cells[arrow.cells.length - 1]
  if (!head) return false

  const occupied = new Set<string>()
  for (const other of arrows) {
    if (other.id === arrow.id) continue
    for (const cell of other.cells) {
      occupied.add(cellKey(cell.row, cell.col))
    }
  }

  const { dr, dc } = DIRECTION_VECTORS[arrow.headDir]
  let r = head.row + dr
  let c = head.col + dc

  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    if (occupied.has(cellKey(r, c))) {
      return false
    }
    r += dr
    c += dc
  }

  return true
}

/**
 * Returns the first currently escapable arrow, or null if none can escape.
 */
export function findHintArrow(
  arrows: readonly PolylineArrow[],
  rows: number,
  cols: number,
): PolylineArrow | null {
  for (const arrow of arrows) {
    if (isArrowClear(arrow, arrows, rows, cols)) {
      return arrow
    }
  }
  return null
}

/**
 * Checks whether an arrow's own body lies along the ray ahead of its head.
 */
function hasSelfBlockingRay(cells: readonly GridCell[], headDir: Direction, rows: number, cols: number): boolean {
  const head = cells[cells.length - 1]
  if (!head) return false

  const bodySet = new Set<string>()
  for (let i = 0; i < cells.length - 1; i++) {
    const cell = cells[i]
    if (cell) {
      bodySet.add(cellKey(cell.row, cell.col))
    }
  }

  const { dr, dc } = DIRECTION_VECTORS[headDir]
  let r = head.row + dr
  let c = head.col + dc
  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    if (bodySet.has(cellKey(r, c))) {
      return true
    }
    r += dr
    c += dc
  }
  return false
}

/**
 * Simulates peeling off clear arrows until either all arrows escape or a deadlock remains.
 */
function simulatePeelOff(
  arrows: readonly PolylineArrow[],
  rows: number,
  cols: number,
): { solvable: boolean; remaining: PolylineArrow[] } {
  let remaining = [...arrows]
  let progress = true

  while (progress && remaining.length > 0) {
    progress = false
    const nextRemaining: PolylineArrow[] = []
    for (const arrow of remaining) {
      if (isArrowClear(arrow, remaining, rows, cols)) {
        progress = true
      } else {
        nextRemaining.push(arrow)
      }
    }
    remaining = nextRemaining
  }

  return {
    solvable: remaining.length === 0,
    remaining,
  }
}

export function verifySolvable(
  arrows: readonly PolylineArrow[],
  rows: number,
  cols: number,
): boolean {
  return simulatePeelOff(arrows, rows, cols).solvable
}

function shuffleInPlace<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const temp = items[i]
    const swap = items[j]
    if (temp !== undefined && swap !== undefined) {
      items[i] = swap
      items[j] = temp
    }
  }
  return items
}

function countFreeNeighbors(
  owner: number[][],
  row: number,
  col: number,
  rows: number,
  cols: number,
): number {
  let count = 0
  for (const dir of ALL_DIRECTIONS) {
    const nr = row + dir.dr
    const nc = col + dir.dc
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && owner[nr]?.[nc] === 0) {
      count++
    }
  }
  return count
}

function assignDistinctColors(
  arrows: PolylineArrow[],
  rows: number,
  cols: number,
  random: () => number,
): PolylineArrow[] {
  const owner = Array.from({ length: rows }, () => Array<number>(cols).fill(0))
  for (const arrow of arrows) {
    for (const cell of arrow.cells) {
      const rowArr = owner[cell.row]
      if (rowArr) {
        rowArr[cell.col] = arrow.id
      }
    }
  }

  const neighbors = new Map<number, Set<number>>()
  for (const arrow of arrows) {
    neighbors.set(arrow.id, new Set<number>())
  }

  for (const arrow of arrows) {
    const adj = neighbors.get(arrow.id)
    if (!adj) continue
    for (const cell of arrow.cells) {
      for (const dir of ALL_DIRECTIONS) {
        const nr = cell.row + dir.dr
        const nc = cell.col + dir.dc
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          const otherId = owner[nr]?.[nc] ?? 0
          if (otherId !== 0 && otherId !== arrow.id) {
            adj.add(otherId)
          }
        }
      }
    }
  }

  const colorMap = new Map<number, string>()
  const paletteOffset = Math.floor(random() * ARROW_PALETTE.length)

  return arrows.map((arrow, index) => {
    const usedByNeighbors = new Set<string>()
    const adj = neighbors.get(arrow.id)
    if (adj) {
      for (const neighborId of adj) {
        const c = colorMap.get(neighborId)
        if (c) usedByNeighbors.add(c)
      }
    }

    let chosenColor = ARROW_PALETTE[(paletteOffset + index) % ARROW_PALETTE.length] ?? '#2563eb'
    for (let k = 0; k < ARROW_PALETTE.length; k++) {
      const candidate = ARROW_PALETTE[(paletteOffset + index + k) % ARROW_PALETTE.length]
      if (candidate && !usedByNeighbors.has(candidate)) {
        chosenColor = candidate
        break
      }
    }

    colorMap.set(arrow.id, chosenColor)
    return {
      ...arrow,
      color: chosenColor,
    }
  })
}

function countBlockedBy(
  candidate: PolylineArrow,
  pool: readonly PolylineArrow[],
  rows: number,
  cols: number,
): number {
  const candidateCells = new Set(candidate.cells.map((c) => cellKey(c.row, c.col)))
  let blockedCount = 0

  for (const other of pool) {
    if (other.id === candidate.id) continue
    const head = other.cells[other.cells.length - 1]
    if (!head) continue
    const { dr, dc } = DIRECTION_VECTORS[other.headDir]
    let r = head.row + dr
    let c = head.col + dc
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      if (candidateCells.has(cellKey(r, c))) {
        blockedCount++
        break
      }
      r += dr
      c += dc
    }
  }

  return blockedCount
}

/**
 * Generates a 100% solvable multi-cell orthogonal polyline arrow puzzle.
 */
export function generatePolylinePuzzle(
  rows: number,
  cols: number,
  options: GeneratePuzzleOptions = {},
): PolylineArrow[] {
  const random = options.random ?? Math.random
  const minLen = Math.max(2, options.minArrowLength ?? 2)
  const defaultMax = Math.min(12, Math.max(5, Math.floor((rows + cols) * 0.55)))
  const maxLen = Math.max(minLen, options.maxArrowLength ?? defaultMax)

  const owner = Array.from({ length: rows }, () => Array<number>(cols).fill(0))
  const allCells: GridCell[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      allCells.push({ row: r, col: c })
    }
  }
  shuffleInPlace(allCells, random)

  const arrows: PolylineArrow[] = []
  let nextId = 1

  for (const seed of allCells) {
    if ((owner[seed.row]?.[seed.col] ?? 1) !== 0) continue

    const targetLen = minLen + Math.floor(random() * (maxLen - minLen + 1))
    const path: GridCell[] = [seed]
    const seedRow = owner[seed.row]
    if (seedRow) {
      seedRow[seed.col] = nextId
    }

    let prevDir: Direction | null = null

    while (path.length < targetLen) {
      const tip = path[path.length - 1]
      if (!tip) break

      const candidates: Array<{ cell: GridCell; dir: Direction; weight: number }> = []
      for (const dir of ALL_DIRECTIONS) {
        const nr = tip.row + dir.dr
        const nc = tip.col + dir.dc
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue
        if ((owner[nr]?.[nc] ?? 1) !== 0) continue

        // Prefer a mix of bends (~48%) and straight segments, slightly favoring edge-hugging cells
        const freeDegree = countFreeNeighbors(owner, nr, nc, rows, cols)
        const bendBonus = prevDir !== null && dir.key !== prevDir ? 1.15 : 1.0
        const packingBonus = freeDegree <= 1 ? 1.5 : freeDegree === 2 ? 1.2 : 1.0
        candidates.push({
          cell: { row: nr, col: nc },
          dir: dir.key,
          weight: bendBonus * packingBonus,
        })
      }

      if (candidates.length === 0) break

      const totalWeight = candidates.reduce((acc, item) => acc + item.weight, 0)
      let roll = random() * totalWeight
      let chosen = candidates[0]
      for (const candidate of candidates) {
        roll -= candidate.weight
        if (roll <= 0) {
          chosen = candidate
          break
        }
      }

      if (!chosen) break
      path.push(chosen.cell)
      const chosenRow = owner[chosen.cell.row]
      if (chosenRow) {
        chosenRow[chosen.cell.col] = nextId
      }
      prevDir = chosen.dir
    }

    if (path.length < 2) {
      // Release single isolated cell
      if (seedRow) {
        seedRow[seed.col] = 0
      }
      continue
    }

    // Pick orientation (forward vs reversed) preferring one without self-blocking rays
    const forwardDir = computeHeadDir(path)
    const reversedPath = [...path].reverse()
    const reversedDir = computeHeadDir(reversedPath)

    const forwardSelfBlocks = hasSelfBlockingRay(path, forwardDir, rows, cols)
    const reversedSelfBlocks = hasSelfBlockingRay(reversedPath, reversedDir, rows, cols)

    let chosenCells = path
    let chosenDir = forwardDir

    if (forwardSelfBlocks && !reversedSelfBlocks) {
      chosenCells = reversedPath
      chosenDir = reversedDir
    } else if (!forwardSelfBlocks && !reversedSelfBlocks && random() < 0.5) {
      chosenCells = reversedPath
      chosenDir = reversedDir
    }

    arrows.push({
      id: nextId++,
      color: ARROW_PALETTE[0] ?? '#2563eb',
      cells: chosenCells,
      headDir: chosenDir,
    })
  }

  // Peel-off verification & deadlock repair loop (guarantees 100% solvability)
  let sim = simulatePeelOff(arrows, rows, cols)
  let safetyGuard = arrows.length * 4 + 20

  while (!sim.solvable && safetyGuard > 0) {
    safetyGuard--
    const stuckIds = new Set(sim.remaining.map((a) => a.id))
    let repaired = false

    // 1. Try reversing a stuck arrow so it can immediately escape from the stuck set
    for (let i = 0; i < arrows.length; i++) {
      const arrow = arrows[i]
      if (!arrow || !stuckIds.has(arrow.id)) continue

      const reversedCells = [...arrow.cells].reverse()
      const reversedDir = computeHeadDir(reversedCells)
      if (hasSelfBlockingRay(reversedCells, reversedDir, rows, cols)) continue

      const candidate: PolylineArrow = { ...arrow, cells: reversedCells, headDir: reversedDir }
      if (isArrowClear(candidate, sim.remaining, rows, cols)) {
        arrows[i] = candidate
        repaired = true
        break
      }
    }

    // 2. Try trimming 1 cell from the head of a stuck arrow (length > 2) to open an exit
    if (!repaired) {
      for (let i = 0; i < arrows.length; i++) {
        const arrow = arrows[i]
        if (!arrow || !stuckIds.has(arrow.id) || arrow.cells.length <= 2) continue

        const trimmedCells = arrow.cells.slice(0, -1)
        const trimmedDir = computeHeadDir(trimmedCells)
        if (hasSelfBlockingRay(trimmedCells, trimmedDir, rows, cols)) continue

        const candidate: PolylineArrow = { ...arrow, cells: trimmedCells, headDir: trimmedDir }
        if (isArrowClear(candidate, sim.remaining, rows, cols)) {
          arrows[i] = candidate
          repaired = true
          break
        }
      }
    }

    // 3. Try any reversal that reduces the stuck arrow count
    if (!repaired) {
      let bestIndex = -1
      let bestCandidate: PolylineArrow | null = null
      let bestStuckCount = sim.remaining.length

      for (let i = 0; i < arrows.length; i++) {
        const arrow = arrows[i]
        if (!arrow || !stuckIds.has(arrow.id)) continue

        const reversedCells = [...arrow.cells].reverse()
        const reversedDir = computeHeadDir(reversedCells)
        const candidate: PolylineArrow = { ...arrow, cells: reversedCells, headDir: reversedDir }

        const trial = arrows.map((item, idx) => (idx === i ? candidate : item))
        const trialSim = simulatePeelOff(trial, rows, cols)
        if (trialSim.remaining.length < bestStuckCount) {
          bestStuckCount = trialSim.remaining.length
          bestIndex = i
          bestCandidate = candidate
        }
      }

      if (bestIndex !== -1 && bestCandidate) {
        arrows[bestIndex] = bestCandidate
        repaired = true
      }
    }

    // 4. Fallback: prune the single stuck arrow blocking the most other stuck arrows
    if (!repaired && sim.remaining.length > 0) {
      let worstId = sim.remaining[0]?.id ?? -1
      let worstScore = -1
      for (const stuckArrow of sim.remaining) {
        const score = countBlockedBy(stuckArrow, sim.remaining, rows, cols)
        if (score > worstScore) {
          worstScore = score
          worstId = stuckArrow.id
        }
      }
      const removeIdx = arrows.findIndex((a) => a.id === worstId)
      if (removeIdx !== -1) {
        arrows.splice(removeIdx, 1)
      }
    }

    sim = simulatePeelOff(arrows, rows, cols)
  }

  // Re-number sequentially (1..N) and apply neighbor-distinct vibrant colors
  const normalized: PolylineArrow[] = arrows.map((arrow, idx) => ({
    ...arrow,
    id: idx + 1,
  }))

  return assignDistinctColors(normalized, rows, cols, random)
}

export function useArrowGenerator() {
  return {
    DIFFICULTIES,
    ARROW_PALETTE,
    DIRECTION_VECTORS,
    computeHeadDir,
    isArrowClear,
    findHintArrow,
    verifySolvable,
    generatePolylinePuzzle,
  }
}
