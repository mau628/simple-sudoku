<template>
  <dialog ref="dialog" class="app-dialog" :aria-labelledby="titleId" @close="onClose" @click="onBackdropClick">
    <form method="dialog" class="app-dialog__body">
      <h2 :id="titleId" class="app-dialog__title">{{ options.title }}</h2>
      <p v-if="options.message" class="app-dialog__message">{{ options.message }}</p>
      <div class="buttons is-right app-dialog__actions">
        <button v-if="options.cancelText" class="button" value="cancel">{{ options.cancelText }}</button>
        <button class="button is-primary" value="confirm" autofocus>{{ options.confirmText }}</button>
      </div>
    </form>
  </dialog>
</template>
<script lang="ts" setup>
export type DialogOptions = {
  title: string;
  message?: string;
  confirmText: string;
  /** Omit for a single-action dialog. */
  cancelText?: string;
};

const titleId = useId();
const dialog = ref<HTMLDialogElement>();
const options = ref<DialogOptions>({ title: '', confirmText: 'OK' });
let resolver: ((confirmed: boolean) => void) | null = null;

/** Opens a modal dialog; resolves true when the confirm button is used. */
const ask = (opts: DialogOptions) => {
  options.value = opts;
  dialog.value!.returnValue = '';
  dialog.value!.showModal();
  return new Promise<boolean>(resolve => { resolver = resolve; });
};

const onClose = () => {
  resolver?.(dialog.value!.returnValue === 'confirm');
  resolver = null;
};

// Clicking the backdrop (the dialog element itself, outside the body) dismisses it
const onBackdropClick = (event: MouseEvent) => {
  if (event.target === dialog.value) dialog.value!.close();
};

defineExpose({ ask });
</script>
<style lang="scss" scoped>
.app-dialog {
  width: min(24rem, calc(100vw - 2rem));
  padding: 0;
  border: 1px solid var(--bulma-border);
  border-radius: var(--bulma-radius-large);
  background: var(--bulma-scheme-main);
  color: var(--bulma-text);
  box-shadow: var(--bulma-shadow);

  &::backdrop {
    background: rgb(10 10 10 / 0.5);
  }
}

.app-dialog__body {
  padding: 1.5rem;
}

.app-dialog__title {
  margin-bottom: 0.5rem;
  color: var(--bulma-text-strong);
  font-size: 1.25rem;
  font-weight: 600;
}

.app-dialog__message {
  margin-bottom: 1.5rem;
}

.app-dialog__actions {
  margin-bottom: 0;
}
</style>
