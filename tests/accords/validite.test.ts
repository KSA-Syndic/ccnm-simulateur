/** Contrôles appliqués à chaque accord de src/accords/ : un nouvel accord est vérifié sans test dédié. */
import { describe, expect, it } from 'vitest';
import '@/accords';
import { listAgreements } from '@/domain/agreements/registry';
import { NATIONAL_MODALITY_ENTRIES } from '@/domain/convention/nationalModalityRegistry';
import type { WizardSituationInput } from '@/domain/remuneration/compute';

/** Champs de la situation : une clé d'accord homonyme lirait la saisie du formulaire. */
const CHAMPS_SITUATION: (keyof WizardSituationInput | 'typeNuit' | 'forfait')[] = [
  'anciennete',
  'pointTerritorial',
  'tauxActivite',
  'experiencePro',
  'travailNuit',
  'typeNuit',
  'heuresNuit',
  'travailDimanche',
  'heuresDimanche',
  'travailHeuresSup',
  'heuresSup',
  'travailJoursSupForfait',
  'joursSupForfait',
  'forfait',
];
const CLES_MODALITES = new Set(
  NATIONAL_MODALITY_ENTRIES.flatMap((e) => [e.modalite.stateKeyActif, e.modalite.stateKeyHeures]),
);

describe.each(listAgreements().map((a) => [a.id, a] as const))('accord %s', (_id, accord) => {
  const primes = accord.primes ?? [];

  it('identifiants de primes uniques', () => {
    const ids = primes.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('clés de saisie distinctes de la situation et des modalités nationales', () => {
    for (const p of primes) {
      for (const cle of [p.stateKeyActif, p.stateKeyHeures].filter(Boolean)) {
        expect(CHAMPS_SITUATION, `${p.id} : ${cle}`).not.toContain(cle);
        expect(CLES_MODALITES.has(cle!), `${p.id} : ${cle}`).toBe(false);
      }
    }
  });

  it('valeurs cohérentes', () => {
    for (const p of primes) {
      expect(Number.isFinite(p.valeurAccord) && p.valeurAccord >= 0, p.id).toBe(true);
      if (p.moisVersement !== undefined) {
        expect(p.moisVersement >= 1 && p.moisVersement <= 12, p.id).toBe(true);
      }
      if (p.valueType === 'majorationHoraire') expect(p.stateKeyHeures, p.id).toBeTruthy();
    }
    if (accord.anciennete) {
      const paliers = Object.keys(accord.anciennete.barème).map(Number);
      expect(Math.max(...paliers)).toBeLessThanOrEqual(accord.anciennete.plafond);
      expect(Math.min(...paliers)).toBeGreaterThanOrEqual(accord.anciennete.seuil);
    }
    if (accord.repartition13Mois) {
      const m = accord.repartition13Mois.moisVersement;
      expect(m >= 1 && m <= 12).toBe(true);
    }
  });
});
