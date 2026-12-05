import { describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import StepClassification from '@/features/wizard/StepClassification.vue';
import { useWizardStore } from '@/stores/wizard';
import { createFreshPinia } from '../helpers/pinia';
import { CONFIG } from '@/domain/config';
import { calculateClassification } from '@/domain/classification/engine';

describe('StepClassification (1b)', () => {
  it('affiche les classes comme numéro seul (sans préfixe groupe)', async () => {
    const pinia = createFreshPinia();
    useWizardStore(pinia).$patch({ groupe: 'B', classe: 3 });

    const w = mount(StepClassification, {
      global: { plugins: [pinia] },
      attachTo: document.body,
    });

    await w.findAll('.choice-card')[0]!.trigger('click');
    await flushPromises();

    const labels = w.findAll('#select-classe option').map((o) => o.text().trim());
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every((t) => /^\d+$/.test(t))).toBe(true);

    w.unmount();
  });

  it('changement de groupe : réinitialise la classe sur la 1re du groupe', async () => {
    const pinia = createFreshPinia();
    useWizardStore(pinia).$patch({ groupe: 'B', classe: 4 });

    const w = mount(StepClassification, {
      global: { plugins: [pinia] },
      attachTo: document.body,
    });

    await w.findAll('.choice-card')[0]!.trigger('click');
    await flushPromises();

    await w.find('#select-groupe').setValue('A');
    await flushPromises();

    expect(useWizardStore(pinia).classe).toBe(1);

    w.unmount();
  });

  it('estimation : la classe estimée est conservée même si le groupe change', async () => {
    const pinia = createFreshPinia();
    const wizard = useWizardStore(pinia);
    wizard.$patch({ groupe: 'A', classe: 1 });
    const scores = [6, 6, 6, 6, 6, 6]; // E10 : pas la première classe du groupe E
    const attendu = calculateClassification(scores);
    expect(attendu.groupe).not.toBe('A');

    const w = mount(StepClassification, { global: { plugins: [pinia] }, attachTo: document.body });
    await w.findAll('.choice-card')[1]!.trigger('click');
    CONFIG.CRITERES.forEach((c, i) => (wizard.scores[c.id] = scores[i]!));
    await flushPromises();
    await w
      .findAll('button')
      .find((b) => /^Valider/.test(b.text()))!
      .trigger('click');
    await flushPromises();

    expect(wizard.groupe).toBe(attendu.groupe);
    expect(wizard.classe).toBe(attendu.classe);
    w.unmount();
  });
});
