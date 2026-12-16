export const DIRECTIONS = [
  { key: 'up', dr: -1, dc: 0, symbol: '↑', label: 'up' },
  { key: 'right', dr: 0, dc: 1, symbol: '→', label: 'right' },
  { key: 'down', dr: 1, dc: 0, symbol: '↓', label: 'down' },
  { key: 'left', dr: 0, dc: -1, symbol: '←', label: 'left' },
]

export const DIRECTION_MAP = Object.fromEntries(
  DIRECTIONS.map((dir) => [dir.key, dir])
)

export const DIFFICULTIES = [
  { id: 'easy', label: 'Easy (4×4)', size: 4, fillRatio: 0.75, baseBonus: 100 },
  { id: 'medium', label: 'Medium (5×5)', size: 5, fillRatio: 0.78, baseBonus: 200 },
  { id: 'hard', label: 'Hard (6×6)', size: 6, fillRatio: 0.8, baseBonus: 350 },
]

/**
 * Checks whether the ray from (row, col) in the given direction
 * reaches the edge of the grid without hitting another tile.
 */
export function isRayClear(grid, row, col, dirKey) {
  const size = grid.length
  const { dr, dc } = DIRECTION_MAP[dirKey]
  let r = row + dr
  let c = col + dc

  while (r >= 0 && r < size && c >= 0 && c < size) {
    if (grid[r][c] !== null) {
      return false
    }
    r += dr
    c += dc
  }
  return true
}

/**
 * Checks if a tile placed at (row, col) blocks at least one existing tile's ray.
 */
function blocksAnyExistingTile(grid, row, col) {
  const size = grid.length
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const tile = grid[r][c]
      if (!tile) continue
      const { dr, dc } = DIRECTION_MAP[tile.dir]
      if (dr === 0 && r === row) {
        if ((dc > 0 && col > c) || (dc < 0 && col < c)) return true
      } else if (dc === 0 && c === col) {
        if ((dr > 0 && row > r) || (dr < 0 && row < r)) return true
      }
    }
  }
  return false
}

/**
 * Generates a 100% solvable arrow puzzle by placing tiles in reverse removal order.
 * Every placed tile has a clear ray past all previously placed tiles, guaranteeing
 * that removing tiles in reverse placement order always clears the board.
 */
export function generatePuzzle(size, fillRatio = 0.75) {
  const grid = Array.from({ length: size }, () => Array(size).fill(null))
  const targetCount = Math.max(4, Math.floor(size * size * fillRatio))
  let nextId = 1

  for (let placed = 0; placed < targetCount; placed++) {
    const blockingCandidates = []
    const allCandidates = []

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] !== null) continue
        const blocks = placed > 0 && blocksAnyExistingTile(grid, r, c)

        for (const dir of DIRECTIONS) {
          if (isRayClear(grid, r, c, dir.key)) {
            const candidate = { r, c, dir: dir.key }
            allCandidates.push(candidate)
            if (blocks) {
              blockingCandidates.push(candidate)
            }
          }
        }
      }
    }

    if (allCandidates.length === 0) break

    const useBlocking = blockingCandidates.length > 0 && Math.random() < 0.75
    const pool = useBlocking ? blockingCandidates : allCandidates
    const pick = pool[Math.floor(Math.random() * pool.length)]

    grid[pick.r][pick.c] = {
      id: nextId++,
      dir: pick.dir,
    }
  }

  return grid
}

/**
 * Returns the coordinates of the first movable tile, or null if none exist.
 */
export function findHint(grid) {
  const size = grid.length
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const tile = grid[r][c]
      if (tile && isRayClear(grid, r, c, tile.dir)) {
        return { row: r, col: c }
      }
    }
  }
  return null
}

export function countRemainingTiles(grid) {
  let count = 0
  for (const row of grid) {
    for (const cell of row) {
      if (cell !== null) count++
    }
  }
  return count
}
