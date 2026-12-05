import { CONFIG } from '../config';
import { produit, quotient } from './rounding';

/** Année minimale pour une date d'embauche (rejette les années à 2 chiffres type 0020). */
const HIRE_DATE_MIN_YEAR = 1950;

/**
 * Date ISO (AAAA-MM-JJ) complète et crédible — à utiliser avant d'afficher la courbe ou d'ouvrir la saisie.
 * Ne pas se fier au seul format : une saisie partielle peut produire 0020-01-01.
 */
export function isCompleteIsoDateString(
  v: string,
  options?: { minYear?: number; maxYear?: number },
): boolean {
  const trimmed = v.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;

  const parts = trimmed.split('-');
  const y = Number.parseInt(parts[0] ?? '', 10);
  const m = Number.parseInt(parts[1] ?? '', 10);
  const d = Number.parseInt(parts[2] ?? '', 10);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return false;

  const minYear = options?.minYear ?? HIRE_DATE_MIN_YEAR;
  const maxYear = options?.maxYear ?? new Date().getFullYear() + 1;
  if (y < minYear || y > maxYear) return false;

  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return false;

  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/**
 * Date `AAAA-MM-JJ` à minuit heure locale (`new Date('AAAA-MM-JJ')` lit l'heure UTC, ce qui
 * décale d'un jour à l'ouest de Greenwich) ; autre format : lecture standard. `null` si invalide.
 */
export function parseIsoLocal(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function getWorkingDaysBetween(startDate: Date, endDate: Date): number {
  const start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  if (start.getTime() > end.getTime()) return 0;
  let count = 0;
  const d = new Date(start);
  while (d.getTime() <= end.getTime()) {
    const day = d.getDay();
    if (day >= 1 && day <= 5) count++;
    d.setDate(d.getDate() + 1);
  }
  return count;
}

/**
 * Mois partiellement travaillé (embauche et/ou rupture en cours de mois) :
 * jours ouvrés travaillés du `debut` à la `fin` inclus, rapportés à la référence CCN.
 */
export function computeSalaireProrataPeriode(
  salaireMensuelComplet: number,
  debut: Date,
  fin: Date,
): number {
  const joursOuvres = getWorkingDaysBetween(debut, fin);
  const joursRef = CONFIG.JOURS_OUVRES_CCN;
  if (joursRef <= 0) return salaireMensuelComplet;
  if (joursOuvres >= joursRef) return salaireMensuelComplet;
  return quotient(produit(salaireMensuelComplet, joursOuvres), joursRef);
}

/** Noms des mois en français (index 0 = janvier). */
export const MOIS_LONGS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

/** Date du jour en toutes lettres (ex. « 8 octobre 2026 »). */
export function todayFrLong(): string {
  return new Date().toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Horodatage AAAA-MM-JJ pour les noms de fichiers exportés. */
export function fileDateStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
