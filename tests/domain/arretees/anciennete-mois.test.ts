import { describe, expect, it } from 'vitest';
import { calculateSalaireMensuelDuPourPeriode } from '@/domain/arretees/salaireDuMensuel';
import { baseWizardInput } from '../../helpers/remuneration';

/** Prime d'ancienneté de branche (dès 3 ans, hors assiette SMH) : elle s'ajoute au dû du mois. */
function du(periodKey: string, dateEmbauche: string) {
  return calculateSalaireMensuelDuPourPeriode(baseWizardInput({ classe: 5, groupe: 'C' }), {
    periodKey,
    dateEmbauche,
    nbMois: 12,
    smhSeul: false,
  }).salaireMensuelDu;
}

describe('ancienneté des mois d’arriérés', () => {
  it('compte les années à la date anniversaire, même sans 29 février dans la période', () => {
    // Embauche le 1er mars 2024 : 3 ans pile au 1er mars 2027 (1 095 jours, aucun 29 février).
    expect(du('2027-03', '2024-03-01')).toBeGreaterThan(du('2027-02', '2024-03-01'));
  });
});
