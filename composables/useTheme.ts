export type Theme = 'light' | 'dark'

// Must match the inline script in nuxt.config.ts, which applies the saved
// theme before the first paint.
export const THEME_STORAGE_KEY = 'sdk-theme'

/**
 * Light/dark theme following the operating system by default.
 *
 * Without a saved choice, no `data-theme` is set and Bulma follows
 * `prefers-color-scheme`. Toggling to the theme the system already uses
 * clears the saved choice, so the page goes back to following the system.
 */
export const useTheme = () => {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const systemTheme = ref<Theme>(media.matches ? 'dark' : 'light')
  const saved = localStorage.getItem(THEME_STORAGE_KEY)
  const override = ref<Theme | null>(saved === 'light' || saved === 'dark' ? saved : null)

  const onSystemChange = (event: MediaQueryListEvent) => {
    systemTheme.value = event.matches ? 'dark' : 'light'
  }
  onMounted(() => media.addEventListener('change', onSystemChange))
  onBeforeUnmount(() => media.removeEventListener('change', onSystemChange))

  const theme = computed<Theme>(() => override.value ?? systemTheme.value)

  watchEffect(() => {
    const root = document.documentElement
    if (override.value) {
      root.dataset.theme = override.value
      localStorage.setItem(THEME_STORAGE_KEY, override.value)
    } else {
      delete root.dataset.theme
      localStorage.removeItem(THEME_STORAGE_KEY)
    }
  })

  const toggleTheme = () => {
    const next: Theme = theme.value === 'dark' ? 'light' : 'dark'
    override.value = next === systemTheme.value ? null : next
  }

  return { theme, toggleTheme }
}
