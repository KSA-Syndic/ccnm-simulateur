import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/accords';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import FloatingBlock from '@/features/arretees/FloatingBlock.vue';
import { useArreteesStore } from '@/stores/arretees';
import { useWizardStore } from '@/stores/wizard';

/** Frise de deux mois (embauche en janvier 2024, date du jour figée en février 2024). */
function arreteesSurDeuxMois() {
  setActivePinia(createPinia());
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2024, 1, 10));
  useWizardStore().currentStep = 4;
  const store = useArreteesStore();
  store.dateEmbauche = '2024-01-01';
  return store;
}

describe('FloatingBlock', () => {
  afterEach(() => vi.useRealTimers());

  it('Entrée enchaîne sur le mois suivant et focus le champ', async () => {
    const store = arreteesSurDeuxMois();
    store.currentPeriodIndex = 0;

    const focusSpy = vi.spyOn(HTMLInputElement.prototype, 'focus').mockImplementation(() => {});
    const selectSpy = vi.spyOn(HTMLInputElement.prototype, 'select').mockImplementation(() => {});

    const w = mount(FloatingBlock, { attachTo: document.body });
    w.vm.show(0);
    await flushPromises();

    const input = w.find('[data-numeric-input="decimal"]');
    await input.setValue('2500');
    await input.trigger('keydown', { key: 'Enter' });
    await flushPromises();

    expect(store.periodes[0]?.salaireVerse).toBe(2500);
    expect(store.currentPeriodIndex).toBe(1);
    expect(focusSpy).toHaveBeenCalled();
    expect(selectSpy).toHaveBeenCalled();

    focusSpy.mockRestore();
    selectSpy.mockRestore();
    w.unmount();
  });

  it('Échap ferme et émet dismissed', async () => {
    const store = arreteesSurDeuxMois();
    store.currentPeriodIndex = 0;

    const w = mount(FloatingBlock, { attachTo: document.body });
    w.vm.show(0);
    await flushPromises();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(w.emitted('dismissed')).toBeTruthy();
    expect(w.find('#floating-input-block').exists()).toBe(false);

    w.unmount();
  });
});
