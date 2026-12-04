/** Règles qui lient les saisies de la situation au statut et au contrat. */

export interface TempsDeTravail {
  forfait: '35h' | 'heures' | 'jours';
  travailHeuresSup: boolean;
  heuresSup: number;
  travailJoursSupForfait: boolean;
  joursSupForfait: number;
}

/**
 * Saisies incompatibles avec le contrat remises à zéro : pas d'heures sup. en forfait jours,
 * pas de jours rachetés hors forfait jours ; les forfaits sont réservés aux cadres.
 */
export function normaliserTempsDeTravail(
  s: TempsDeTravail,
  cadre: boolean,
): Partial<TempsDeTravail> {
  const patch: Partial<TempsDeTravail> =
    cadre && s.forfait === 'jours'
      ? { travailHeuresSup: false, heuresSup: 0 }
      : { travailJoursSupForfait: false, joursSupForfait: 0 };
  if (!cadre && s.forfait !== '35h') patch.forfait = '35h';
  return patch;
}

/** L'expérience professionnelle ne peut pas être inférieure à l'ancienneté dans l'entreprise. */
export function experienceProMinimale(anciennete: unknown): number {
  return Math.max(0, Math.floor(Number(anciennete) || 0));
}
