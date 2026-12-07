// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  app: {
    head: {
      titleTemplate: 'Simple Sudoku',
      htmlAttrs: { lang: 'en' },
      meta: [
        // Native controls (radios, scrollbars) follow the active theme
        { name: 'color-scheme', content: 'light dark' },
        { name: 'description', content: 'A simple, free Sudoku game with five difficulty levels.' },
      ],
      script: [
        {
          // Apply a saved theme before the first paint to avoid a flash.
          // Without one, Bulma follows prefers-color-scheme. Key must match
          // THEME_STORAGE_KEY in composables/useTheme.ts.
          innerHTML: "try{var t=localStorage.getItem('sdk-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}",
        },
      ],
    }
  },
  compatibilityDate: '2025-07-15',
  css: [
    'bulma',
  ],
  devtools: { enabled: true },
  runtimeConfig: {
    public: {
      repoUrl: 'https://github.com/mau628/simple-sudoku',
      coffeeUrl: 'https://buymeacoffee.com/mau628',
    },
  },
  ssr: false,
  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: '@use "bulma/sass/utilities" as *;'
        }
      }
    }
  }
})
