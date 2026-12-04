import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/accords';
import { useArreteesStore } from '@/stores/arretees';
import { useWizardStore } from '@/stores/wizard';
import { createFreshPinia } from '../helpers/pinia';

/** Store des arriérés sur l'étape 4, embauche en janvier 2025 (frise de janvier à mars 2025). */
function arreteesEtape4() {
  const pinia = createFreshPinia();
  useWizardStore(pinia).currentStep = 4;
  const a = useArreteesStore(pinia);
  a.dateEmbauche = '2025-01-01';
  return a;
}

describe('useArreteesStore', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2025, 2, 15));
  });
  afterEach(() => vi.useRealTimers());

  it('frise calculée depuis la date d’embauche, salaire dû renseigné', () => {
    const a = arreteesEtape4();
    expect(a.periodes.map((p) => p.periodKey)).toEqual(['2025-01', '2025-02', '2025-03']);
    expect(a.periodes.every((p) => p.salaireDu > 0)).toBe(true);
  });

  it('setSalaireVerse met à jour la période ciblée', () => {
    const a = arreteesEtape4();
    a.setSalaireVerse(1, 1900);
    expect(a.periodes.map((p) => p.salaireVerse)).toEqual([undefined, 1900, undefined]);
    expect(a.salairesVerses).toEqual({ '2025-02': 1900 });
  });

  it('la synthèse suit la frise et disparaît à la saisie suivante', () => {
    const a = arreteesEtape4();
    a.setSalaireVerse(0, 1500);
    a.summaryRequested = true;
    expect(a.summary?.totalArretees).toBeGreaterThan(0);
    a.setSalaireVerse(0, 1600);
    expect(a.summary).toBeNull();
  });

  it('setSalaireVerse ignore un index hors frise', () => {
    const a = arreteesEtape4();
    a.setSalaireVerse(99, 5000);
    expect(a.salairesVerses).toEqual({});
  });

  it('frise non recalculée tant que l’étape 4 est masquée', () => {
    const a = arreteesEtape4();
    const frise = a.periodesDues;
    useWizardStore().currentStep = 2;
    a.surSMHSeul = false;
    expect(a.periodesDues).toBe(frise);
    useWizardStore().currentStep = 4;
    expect(a.periodesDues).not.toBe(frise);
  });

  it('changementClassification : complet seulement avec date et classe antérieure', () => {
    const a = useArreteesStore(createFreshPinia());
    expect(a.changementClassification).toBeNull();
    a.dateChangementClassification = '2025-03-01';
    expect(a.changementClassification).toBeNull();
    a.classeAvantChangement = 4;
    expect(a.changementClassification).toEqual({ date: '2025-03-01', groupe: 'B', classe: 4 });
  });

  it('dateRuptureEffective : case cochée et date postérieure à l’embauche', () => {
    const a = useArreteesStore(createFreshPinia());
    a.$patch({ dateEmbauche: '2024-02-01', dateRupture: '2025-06-30' });
    expect(a.dateRuptureEffective).toBeNull();
    a.ruptureContrat = true;
    expect(a.dateRuptureEffective).toBe('2025-06-30');
    a.dateRupture = '2023-12-31';
    expect(a.dateRuptureEffective).toBeNull();
  });
});
