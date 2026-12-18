export type ThemeName = 'light' | 'dark'

const loadedThemes = new Set<ThemeName>()
let currentTheme: ThemeName = 'light'

async function loadThemeStylesheet(theme: ThemeName): Promise<void> {
  if (loadedThemes.has(theme)) return

  if (theme === 'dark') {
    await import('./theme-dark.css')
  } else {
    await import('./theme-light.css')
  }

  loadedThemes.add(theme)
}

/**
 * Applies the requested theme strictly in-memory (no localStorage or cookies).
 */
export async function applyTheme(theme: ThemeName): Promise<ThemeName> {
  await loadThemeStylesheet(theme)
  currentTheme = theme

  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }

  return currentTheme
}

export function getActiveTheme(): ThemeName {
  return currentTheme
}

export async function toggleActiveTheme(): Promise<ThemeName> {
  const next: ThemeName = currentTheme === 'light' ? 'dark' : 'light'
  return applyTheme(next)
}
