import { describe, expect, it } from 'vitest';
import { defineAgreement } from '@/domain/agreements/agreement';
import { getAccordDefsForRemuneration } from '@/domain/agreements/elementDefs';
import { resolvePrimeDefaultHours } from '@/domain/agreements/primeUiDefaults';
import { computeElement } from '@/domain/remuneration/engine';
import { makeCtx } from '../../helpers/computeContext';

const prime = {
  id: 'majorationTest',
  label: 'Majoration test',
  valueType: 'majorationHoraire' as const,
  valeurAccord: 0.2,
  unit: '%',
  stateKeyActif: 'majorationTest',
  stateKeyHeures: 'heuresMajorationTest',
};
const accord = defineAgreement({
  id: 'test-heures',
  nom: 'Test',
  nomCourt: 'Test',
  url: '',
  dateEffet: '2024-01-01',
  primes: [prime],
});

describe('heures par défaut d’une majoration d’accord', () => {
  it('champ vide : le calcul retient les heures affichées dans le formulaire', () => {
    const def = getAccordDefsForRemuneration(accord).find((d) => d.id === 'majorationTest')!;
    const ctx = makeCtx({ state: { accordInputs: { majorationTest: true } } });
    const heuresAffichees = resolvePrimeDefaultHours(prime);
    expect(computeElement(def, ctx).amount).toBe(
      computeElement(
        def,
        makeCtx({
          state: { accordInputs: { majorationTest: true, heuresMajorationTest: heuresAffichees } },
        }),
      ).amount,
    );
  });
});
