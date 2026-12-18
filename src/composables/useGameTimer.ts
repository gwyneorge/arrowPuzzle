import { ref, type Ref } from 'vue'

export interface GameTimer {
  elapsedSeconds: Ref<number>
  isRunning: Ref<boolean>
  start: () => void
  stop: () => void
  reset: () => void
}

export function formatTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(safeSeconds / 60)
  const secs = safeSeconds % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export function useGameTimer(): GameTimer {
  const elapsedSeconds = ref<number>(0)
  const isRunning = ref<boolean>(false)
  let handle: ReturnType<typeof setInterval> | null = null

  function stop(): void {
    if (handle !== null) {
      clearInterval(handle)
      handle = null
    }
    isRunning.value = false
  }

  function start(): void {
    stop()
    isRunning.value = true
    handle = setInterval(() => {
      elapsedSeconds.value += 1
    }, 1000)
  }

  function reset(): void {
    stop()
    elapsedSeconds.value = 0
  }

  return {
    elapsedSeconds,
    isRunning,
    start,
    stop,
    reset,
  }
}
