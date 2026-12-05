import { describe, expect, it } from 'vitest';
import { defineAgreement } from '@/domain/agreements/agreement';
import { registerAgreement } from '@/domain/agreements/registry';
import { calculateSalaireMensuelDuPourPeriode } from '@/domain/arretees/salaireDuMensuel';
import { SEMANTIC_ID } from '@/domain/types';
import { baseWizardInput } from '../../helpers/remuneration';

registerAgreement(
  defineAgreement({
    id: 'test-panier-inclus',
    nom: 'Test',
    nomCourt: 'Test',
    url: '',
    dateEffet: '2024-01-01',
    primes: [
      {
        id: 'panierAnnuel',
        semanticId: SEMANTIC_ID.PRIME_PANIER_NUIT,
        label: 'Panier annuel',
        valueType: 'montant',
        valeurAccord: 300,
        unit: '€',
        stateKeyActif: 'panierAnnuel',
        // Déclaré à tort dans l'assiette : un panier est une sujétion, toujours exclue.
        inclusDansSMH: true,
        moisVersement: 6,
      },
    ],
  }),
);

describe('primes forfaitaires et assiette SMH', () => {
  it('une sujétion déclarée dans l’assiette reste exclue du dû « minimum seul »', () => {
    const r = calculateSalaireMensuelDuPourPeriode(
      baseWizardInput({
        classe: 5,
        groupe: 'C',
        agreement: { accordActif: true, activeAccordId: 'test-panier-inclus', inputs: {} },
      }),
      { periodKey: '2025-06', dateEmbauche: '2020-01-15', nbMois: 12, smhSeul: true },
    );
    expect(r.primesVerseesCeMois).toBe(0);
  });
});
