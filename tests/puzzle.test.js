import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  DIFFICULTIES,
  countRemainingTiles,
  findHint,
  generatePuzzle,
  isRayClear,
} from '../src/puzzle.js'

describe('Arrow Puzzle logic', () => {
  it('detects clear and blocked rays accurately', () => {
    const grid = [
      [{ id: 1, dir: 'right' }, { id: 2, dir: 'up' }],
      [null, null],
    ]

    assert.equal(isRayClear(grid, 0, 0, 'right'), false)
    assert.equal(isRayClear(grid, 0, 1, 'up'), true)
    assert.equal(isRayClear(grid, 0, 0, 'down'), true)
  })

  it('generates 100% solvable puzzles across all difficulties', () => {
    for (const diff of DIFFICULTIES) {
      for (let run = 0; run < 20; run++) {
        const grid = generatePuzzle(diff.size, diff.fillRatio)
        const initialCount = countRemainingTiles(grid)
        assert.ok(initialCount > 0, `Expected tiles on ${diff.id} board`)

        let steps = 0
        while (countRemainingTiles(grid) > 0) {
          const hint = findHint(grid)
          assert.ok(hint, `Puzzle for ${diff.id} became unsolvable after ${steps} steps`)
          grid[hint.row][hint.col] = null
          steps++
        }
        assert.equal(steps, initialCount)
      }
    }
  })

  it('does not use localStorage or sessionStorage in app source', () => {
    const files = [
      new URL('../src/App.vue', import.meta.url),
      new URL('../src/puzzle.js', import.meta.url),
      new URL('../src/components/ScoreBoard.vue', import.meta.url),
    ]

    for (const fileUrl of files) {
      const content = readFileSync(fileUrl, 'utf8')
      assert.equal(
        /\b(localStorage|sessionStorage)\b/.test(content.replace(/\/\/.*$/gm, '')),
        false,
        `Unexpected browser storage usage in ${fileUrl.pathname}`
      )
    }
  })
})
