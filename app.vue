<template>
  <main class="app-main">
    <Board />
  </main>
  <AppFooter />
</template>
<style lang="scss">
/* Keep native controls in step with a manually chosen theme */
:root[data-theme="light"] {
  color-scheme: light;
}

:root[data-theme="dark"] {
  color-scheme: dark;
}

/* Board colors. Light theme uses Bulma's text colors as they are. */
:root {
  --sdk-line: var(--bulma-text);
  --sdk-line-strong: var(--bulma-text-strong);
  --sdk-digit: var(--bulma-text);
  --sdk-digit-fixed: var(--bulma-text-strong);
  /* Cell backgrounds must be opaque: the board lines show through the gaps */
  --sdk-fixed-bg: color-mix(in srgb, var(--bulma-text) 20%, var(--bulma-scheme-main));
  --sdk-highlight: color-mix(in srgb, var(--bulma-link) 30%, var(--bulma-scheme-main));
  --sdk-related: color-mix(in srgb, var(--bulma-primary) 14%, transparent);
}

/* Dark theme: Bulma's near-white text is too harsh on the board, so lines
   and digits are toned down while staying well above WCAG minimums. */
@mixin sdk-dark-board {
  --sdk-line: hsl(var(--bulma-scheme-h), var(--bulma-scheme-s), 33%);
  --sdk-line-strong: hsl(var(--bulma-scheme-h), var(--bulma-scheme-s), 48%);
  --sdk-digit: hsl(var(--bulma-scheme-h), var(--bulma-scheme-s), 66%);
  --sdk-digit-fixed: hsl(var(--bulma-scheme-h), var(--bulma-scheme-s), 76%);
  --sdk-fixed-bg: hsl(var(--bulma-scheme-h), var(--bulma-scheme-s), 17%);
  --sdk-related: color-mix(in srgb, var(--bulma-primary) 9%, transparent);
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    @include sdk-dark-board;
  }
}

:root[data-theme="dark"] {
  @include sdk-dark-board;
}
</style>
<style scoped>
.app-main {
  padding: 1.5rem 1rem 1rem;
}

@media (min-width: 769px) {
  .app-main {
    padding-top: 3rem;
  }
}
</style>
