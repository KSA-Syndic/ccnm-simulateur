/**
 * Arrondis monétaires : toujours au plafond (en faveur du salarié), une seule fois en fin de calcul
 * (`annualFromMonthly` multiplie par 12 avant d'arrondir).
 */
import Decimal from 'decimal.js';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_CEIL });

/** Nombre fini, sinon `fallback`. */
export function toFiniteNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** Centimes (2 déc.) — plafond. */
export function roundToCents(value: unknown): number {
  const n = toFiniteNumber(value);
  return new Decimal(n).toDecimalPlaces(2, Decimal.ROUND_CEIL).toNumber();
}

/** Euro entier — plafond. */
export function roundToEuro(value: unknown): number {
  return new Decimal(toFiniteNumber(value)).toDecimalPlaces(0, Decimal.ROUND_CEIL).toNumber();
}

/** Taux horaire interne (€/h) — 4 décimales plafond. */
export function roundHourlyRate(value: unknown): number {
  return new Decimal(toFiniteNumber(value)).toDecimalPlaces(4, Decimal.ROUND_CEIL).toNumber();
}

/**
 * Passe d’un montant **mensuel** à un total **annuel** : `× 12` en précision maximale,
 * puis **un seul** arrondi au centime plafond. Ne pas arrondir le mensuel avant la multiplication.
 */
export function annualFromMonthly(monthlyAmount: unknown): number {
  return roundToCents(new Decimal(toFiniteNumber(monthlyAmount)).times(12));
}

/** Somme exacte de montants (sans erreur d'arrondi des flottants). */
export function somme(montants: readonly number[]): number {
  return montants.reduce((s, m) => s.plus(toFiniteNumber(m)), new Decimal(0)).toNumber();
}

/** Produit exact (ex. SMH × taux d'activité) ; à arrondir par l'appelant. */
export function produit(...facteurs: number[]): number {
  return facteurs.reduce((p, f) => p.times(toFiniteNumber(f)), new Decimal(1)).toNumber();
}

/** Quotient exact ; à arrondir par l'appelant. */
export function quotient(dividende: number, diviseur: number): number {
  return new Decimal(toFiniteNumber(dividende)).div(toFiniteNumber(diviseur)).toNumber();
}
