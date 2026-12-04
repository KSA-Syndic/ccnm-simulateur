import { describe, expect, it } from 'vitest';
import '@/accords';
import { getAgreement, registerAgreement } from '@/domain/agreements/registry';
import type { Agreement } from '@/domain/agreements/agreement';
import { computeAnnualTotal } from '@/domain/remuneration/compute';
import { calculateSalaireMensuelDuPourPeriode } from '@/domain/arretees/salaireDuMensuel';
import { baseWizardInput } from '../../helpers/remuneration';

describe('documentation des accords', () => {
  const { documentation: _doc, ...kuhn } = getAgreement('kuhn')!;
  const minimal: Agreement = { ...kuhn, id: 'kuhn-sans-documentation' };
  registerAgreement(minimal);

  it('calcul identique avec ou sans le bloc documentation', () => {
    for (const classe of [1, 5, 11, 14]) {
      for (const anciennete of [0, 2, 4, 10, 30]) {
        const agreementInput = (id: string) =>
          baseWizardInput({
            classe,
            situation: { anciennete, travailNuit: true, heuresNuit: 20 },
            agreement: {
              accordActif: true,
              activeAccordId: id,
              inputs: { primeVacances: true, travailEquipe: true },
            },
          });
        expect(computeAnnualTotal(agreementInput(minimal.id))).toBe(
          computeAnnualTotal(agreementInput('kuhn')),
        );
        const periode = {
          periodKey: '2025-07',
          dateEmbauche: '2015-01-15',
          nbMois: 13,
          smhSeul: false,
        };
        expect(calculateSalaireMensuelDuPourPeriode(agreementInput(minimal.id), periode)).toEqual(
          calculateSalaireMensuelDuPourPeriode(agreementInput('kuhn'), periode),
        );
      }
    }
  });
});
