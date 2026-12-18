import { onMounted, onUnmounted, ref, type Ref } from 'vue'

export interface MediaQueryState {
  isMobile: Ref<boolean>
  isTablet: Ref<boolean>
  isDesktop: Ref<boolean>
  prefersReducedMotion: Ref<boolean>
}

interface QueryBinding {
  query: string
  target: Ref<boolean>
  mql?: MediaQueryList
  listener?: (event: MediaQueryListEvent) => void
}

export function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useMediaQuery(): MediaQueryState {
  const isMobile = ref(false)
  const isTablet = ref(false)
  const isDesktop = ref(true)
  const prefersReducedMotion = ref(false)

  const bindings: QueryBinding[] = [
    { query: '(max-width: 639px)', target: isMobile },
    { query: '(min-width: 640px) and (max-width: 1023px)', target: isTablet },
    { query: '(min-width: 1024px)', target: isDesktop },
    { query: '(prefers-reduced-motion: reduce)', target: prefersReducedMotion },
  ]

  onMounted(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }

    for (const binding of bindings) {
      const mql = window.matchMedia(binding.query)
      binding.mql = mql
      binding.target.value = mql.matches

      const listener = (event: MediaQueryListEvent): void => {
        binding.target.value = event.matches
      }
      binding.listener = listener
      mql.addEventListener('change', listener)
    }
  })

  onUnmounted(() => {
    for (const binding of bindings) {
      if (binding.mql && binding.listener) {
        binding.mql.removeEventListener('change', binding.listener)
      }
    }
  })

  return {
    isMobile,
    isTablet,
    isDesktop,
    prefersReducedMotion,
  }
}
