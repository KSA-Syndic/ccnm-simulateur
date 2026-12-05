import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import '@/accords';
import SalaryModal from '@/features/arretees/SalaryModal.vue';
import { useArreteesStore } from '@/stores/arretees';
import { useWizardStore } from '@/stores/wizard';

/** Frise de janvier à juin 2024 (date du jour figée), un mois déjà saisi. */
function monter() {
  setActivePinia(createPinia());
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2024, 5, 10));
  useWizardStore().currentStep = 4;
  const store = useArreteesStore();
  store.dateEmbauche = '2024-01-01';
  store.setSalairesVerses({ '2024-02': 1800 });
  const w = mount(SalaryModal, { attachTo: document.body });
  return { store, w };
}

describe('SalaryModal — saisie groupée', () => {
  afterEach(() => vi.useRealTimers());

  it('remplit une période (mois non saisis seulement) sans toucher aux autres', async () => {
    const { store, w } = monter();
    (w.vm as unknown as { show: () => void }).show();
    await flushPromises();
    const dialog = document.querySelector('dialog')!;
    const montant = dialog.querySelector<HTMLInputElement>(
      '.salary-modal-groupe input.book-input',
    )!;
    montant.value = '2000';
    montant.dispatchEvent(new Event('input'));
    const [du, au] = dialog.querySelectorAll<HTMLSelectElement>('.salary-modal-groupe select');
    du!.value = '0';
    du!.dispatchEvent(new Event('change'));
    au!.value = '3';
    au!.dispatchEvent(new Event('change'));
    await flushPromises();
    [...dialog.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Appliquer'))!
      .click();
    await flushPromises();
    [...dialog.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Enregistrer'))!
      .click();
    await flushPromises();

    expect(store.salairesVerses).toEqual({
      '2024-01': 2000,
      '2024-02': 1800,
      '2024-03': 2000,
      '2024-04': 2000,
    });
    w.unmount();
  });
});
