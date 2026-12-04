import { CONFIG } from '../config';

/** Année des données (grille SMH, barème débutants) : celle demandée, sinon l'année courante des données. */
const dataYear = (year?: number) => year ?? CONFIG.CURRENT_DATA_YEAR;

/** Grille SMH annuelle (sans barème débutant ni prorata) ; grille courante si l'année est inconnue. */
export function getSmhGridAnnual(classe: number, year?: number): number {
  return CONFIG.SMH_BY_YEAR[dataYear(year)]?.[classe] ?? CONFIG.SMH[classe] ?? 0;
}

/** Classes couvertes par le barème débutants (F11, F12). */
export function hasBaremeDebutant(classe: number): boolean {
  return classe in CONFIG.BAREME_DEBUTANTS;
}

/** Barème débutants applicable : classe couverte et expérience pro sous le seuil. */
export function isBaremeDebutantApplicable(classe: number, experiencePro: unknown): boolean {
  return (
    hasBaremeDebutant(classe) &&
    (Number(experiencePro) || 0) < CONFIG.BAREME_DEBUTANTS_SEUIL_EXP_PRO
  );
}

/** Tranche du barème débutants selon l'expérience : moins de 2 ans → 0, 2 à 4 ans → 2, au-delà → 4. */
export function getBaremeDebutantTranche(experiencePro: number): number {
  const exp = Number(experiencePro) || 0;
  if (exp >= 4) return 4;
  if (exp >= 2) return 2;
  return 0;
}

function getBaremeDebutantAnnual(classe: 11 | 12, tranche: number, year?: number): number {
  const byYear = CONFIG.BAREME_DEBUTANTS_BY_YEAR[dataYear(year)]?.[classe];
  return byYear?.[tranche] ?? CONFIG.BAREME_DEBUTANTS[classe]?.[tranche] ?? 0;
}

/**
 * SMH annuel plein temps, avant prorata d'activité. Avec `experiencePro`, le barème débutants
 * remplace la grille pour les classes 11 et 12 sous le seuil d'expérience.
 */
export function getSmhForClasse(classe: number, year?: number, experiencePro?: number): number {
  if (experiencePro !== undefined && isBaremeDebutantApplicable(classe, experiencePro)) {
    return getBaremeDebutantAnnual(
      classe as 11 | 12,
      getBaremeDebutantTranche(Number(experiencePro) || 0),
      year,
    );
  }
  return getSmhGridAnnual(classe, year);
}
