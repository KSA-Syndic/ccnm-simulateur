/** Configuration globale Vitest. */
import { afterEach } from 'vitest';

afterEach(() => {
  document.body.innerHTML = '';
});

// Génération Word / PDF : jsdom ne fournit pas les URL de blob.
URL.createObjectURL ??= () => 'blob:mock-url';
URL.revokeObjectURL ??= () => {};

// <dialog> : jsdom ne fournit pas showModal / close.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};
