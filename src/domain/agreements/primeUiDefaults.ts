import { CONFIG } from '../config';
import type { Agreement, PrimeDef } from './agreement';
import { getPrimes, resolvePrimeSemanticId } from './agreement';

/** Primes horaires et majorations de l'accord, avec champ « heures / mois ». */
export function getPrimesHoraires(agreement: Agreement | null | undefined): PrimeDef[] {
  return getPrimes(agreement).filter(
    (p) =>
      (p.valueType === 'horaire' || p.valueType === 'majorationHoraire') &&
      p.stateKeyHeures &&
      p.stateKeyActif,
  );
}

/** Heures par défaut affichées / injectées à l’activation d’une modalité horaire. */
export function resolvePrimeDefaultHours(prime: PrimeDef): number {
  if (prime.autoHeures === true) {
    return CONFIG.DUREE_LEGALE_HEURES_MOIS;
  }
  const h = Number(prime.defaultHeures);
  return Number.isFinite(h) ? h : 0;
}

/** Afficher le champ « heures / mois » (masqué si l’accord fixe les heures, ex. prime équipe Kuhn). */
export function shouldShowPrimeHoursField(prime: PrimeDef): boolean {
  return prime.autoHeures !== true && Boolean(prime.stateKeyHeures);
}

/** Afficher le champ « taux / montant unitaire » lorsque l’accord ou le barème fournit une valeur officielle. */
export function shouldShowPrimeOfficialValueField(prime: PrimeDef): boolean {
  return resolvePrimeOfficialValue(prime) != null;
}

export function resolvePrimeOfficialValue(prime: PrimeDef): number | null {
  if (prime.valeurAccord == null) return null;
  const v = Number(prime.valeurAccord);
  return Number.isFinite(v) ? v : null;
}

/**
 * Coche les primes déclarées `defaultActif` qui n'ont encore aucune valeur saisie.
 * Retourne `null` si rien ne change.
 */
export function withDefaultActivePrimes(
  agreement: Agreement,
  inputs: Record<string, unknown>,
): Record<string, unknown> | null {
  const missing = getPrimes(agreement).filter(
    (p) => p.defaultActif === true && inputs[p.stateKeyActif] === undefined,
  );
  if (missing.length === 0) return null;
  return { ...inputs, ...Object.fromEntries(missing.map((p) => [p.stateKeyActif, true])) };
}

type PrimeUiSeedTarget = {
  agreementInputs: Record<string, unknown>;
  nationalPrimeOverrides: Record<string, number>;
};

/**
 * Préremplit heures accord et surcharge de taux/montant (dont panier nuit dans « Autres »).
 * Ne remplace pas une valeur déjà saisie par l’utilisateur.
 */
export function seedAgreementPrimeUiDefaults(
  prime: PrimeDef,
  target: PrimeUiSeedTarget,
): PrimeUiSeedTarget {
  const agreementInputs = { ...target.agreementInputs };
  const nationalPrimeOverrides = { ...target.nationalPrimeOverrides };

  if (shouldShowPrimeHoursField(prime) && prime.stateKeyHeures) {
    const k = prime.stateKeyHeures;
    const cur = agreementInputs[k];
    if (cur == null || cur === '') {
      agreementInputs[k] = resolvePrimeDefaultHours(prime);
    }
  }

  const official = resolvePrimeOfficialValue(prime);
  const sid = resolvePrimeSemanticId(prime);
  if (official != null && sid && !(sid in nationalPrimeOverrides)) {
    nationalPrimeOverrides[sid] = official;
  }

  return { agreementInputs, nationalPrimeOverrides };
}
