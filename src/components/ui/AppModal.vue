<script setup lang="ts">
import { watch, onUnmounted, ref } from 'vue';

const props = defineProps<{
  open: boolean;
  title?: string;
}>();

const emit = defineEmits<{
  close: [];
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close');
}

/** Échap n'est écouté que modale ouverte (sinon chaque modale montée réagirait à toute touche Échap). */
watch(
  () => props.open,
  (val) => {
    if (val) {
      dialogRef.value?.showModal();
      document.addEventListener('keydown', onKeydown);
    } else {
      dialogRef.value?.close();
      document.removeEventListener('keydown', onKeydown);
    }
  },
  // Modale montée déjà ouverte : ouverte dès que le <dialog> existe.
  { immediate: true, flush: 'post' },
);

onUnmounted(() => document.removeEventListener('keydown', onKeydown));
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialogRef"
      class="app-modal"
      :aria-modal="open"
      :aria-label="title"
      @click.self="emit('close')"
    >
      <div class="app-modal__inner" role="document">
        <header v-if="title" class="app-modal__header">
          <h2 class="app-modal__title">
            {{ title }}
          </h2>
          <button type="button" class="app-modal__close" aria-label="Fermer" @click="emit('close')">
            ×
          </button>
        </header>
        <div class="app-modal__body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="app-modal__footer">
          <slot name="footer" />
        </footer>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.app-modal {
  border: var(--charte-border-width) solid var(--charte-color-border-strong);
  border-radius: var(--charte-radius-md);
  padding: 0;
  max-width: min(90vw, 560px);
  width: 100%;
  box-shadow: var(--charte-shadow-modal);
  outline: none;
}
.app-modal::backdrop {
  background: var(--charte-color-overlay-backdrop);
}
.app-modal__inner {
  padding: var(--charte-space-lg);
}
.app-modal__body {
  min-width: 0;
}
.app-modal__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}
.app-modal__title {
  font-size: 1.15rem;
  font-weight: 600;
  margin: 0;
}
.app-modal__close {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  line-height: 1;
  padding: 0.25rem;
  color: var(--charte-color-text-muted);
}
.app-modal__footer {
  margin-top: 1.25rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
</style>
