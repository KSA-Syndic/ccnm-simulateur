import { describe, expect, it } from 'vitest';
import { effectScope } from 'vue';
import { setActivePinia } from 'pinia';
import { useSituationRules } from '@/composables/useSituationRules';
import { normaliserTempsDeTravail } from '@/domain/situation/regles';
import { useSituationStore } from '@/stores/situation';
import { useWizardStore } from '@/stores/wizard';
import { createFreshPinia } from '../helpers/pinia';

function avecRegles(
  classe: number,
  situation: Partial<ReturnType<typeof useSituationStore>['$state']>,
) {
  setActivePinia(createFreshPinia());
  useWizardStore().$patch({ classe });
  useSituationStore().$patch(situation);
  effectScope().run(useSituationRules);
  return useSituationStore();
}

describe('règles de la situation', () => {
  it('cadre en forfait jours : heures sup. remises à zéro', () => {
    const s = avecRegles(11, { forfait: 'jours', travailHeuresSup: true, heuresSup: 12 });
    expect(s.travailHeuresSup).toBe(false);
    expect(s.heuresSup).toBe(0);
  });

  it('non-cadre : forfait ramené à 35 h', () => {
    expect(avecRegles(2, { forfait: 'jours' }).forfait).toBe('35h');
  });

  it('hors forfait jours : jours rachetés remis à zéro', () => {
    expect(
      normaliserTempsDeTravail(
        {
          forfait: 'heures',
          travailHeuresSup: true,
          heuresSup: 4,
          travailJoursSupForfait: true,
          joursSupForfait: 3,
        },
        true,
      ),
    ).toEqual({ travailJoursSupForfait: false, joursSupForfait: 0 });
  });

  it('cadre débutant (F11) : l’expérience suit l’ancienneté', async () => {
    const s = avecRegles(11, { anciennete: 0, experiencePro: 0 });
    s.anciennete = 3;
    await Promise.resolve();
    expect(s.experiencePro).toBe(3);
  });
});
