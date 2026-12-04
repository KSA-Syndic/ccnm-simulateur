/**
 * Accord d'entreprise : ce qu'un fichier de `src/accords/` déclare (guide : docs/ACCORDS.md).
 * Seuls les champs ci-dessous entrent dans le calcul ; le reste du texte de l'accord va dans
 * `documentation`.
 */

export type InclusionSmh = boolean | 'ifSuperiorToConvention';

/** Prime prévue par l'accord. */
export interface PrimeDef {
  id: string;
  label: string;
  /**
   * Sémantique de la prime : une valeur de `SEMANTIC_ID` la compare à la prime nationale de même
   * nature (ou la remplace, avec `remplaceConvention`). Par défaut : `id`.
   */
  semanticId?: string;
  /**
   * - `horaire` : montant par heure (`valeurAccord` €/h) × heures du mois ;
   * - `montant` : montant annuel forfaitaire (`valeurAccord` €), versé en `moisVersement` ;
   * - `majorationHoraire` : taux (`valeurAccord`, ex. 0,15) × taux horaire de base × heures.
   */
  valueType: 'horaire' | 'montant' | 'majorationHoraire';
  valeurAccord: number;
  /** Unité affichée à côté de la valeur (€/h, €, %). */
  unit: string;
  /** Case du formulaire qui active la prime. */
  stateKeyActif: string;
  /** Case cochée à l'activation de l'accord. */
  defaultActif?: boolean;
  /** Champ « heures / mois » (primes horaires et majorations). */
  stateKeyHeures?: string;
  /** Heures préremplies, et retenues si le champ est vide. */
  defaultHeures?: number;
  /** Heures fixées à la durée légale mensuelle (champ heures masqué). */
  autoHeures?: boolean;
  /** Heures proratisées au taux d'activité (temps partiel). */
  prorataActivite?: boolean;
  /** Mois de versement d'une prime forfaitaire (1 à 12). */
  moisVersement?: number;
  /** La prime remplace la prime nationale de même sémantique (sinon : la plus favorable). */
  remplaceConvention?: boolean;
  /** Dans l'assiette de comparaison au SMH ; une prime incluse est toujours versée. */
  inclusDansSMH?: InclusionSmh;
  /** `annees_revolues` : prime forfaitaire due après `annees` ans d'ancienneté. */
  conditionAnciennete?: {
    type: 'aucune' | 'annees_revolues' | 'proratise';
    annees?: number;
    description?: string;
  };
  tooltip?: string;
  sourceArticle?: string;
  conditionTexte?: string;
}

export interface Agreement {
  id: string;
  nom: string;
  nomCourt: string;
  /** Texte de l'accord (lien dans l'en-tête et l'annexe PDF). */
  url: string;
  dateEffet: string;
  dateSignature?: string;
  /** Prime d'ancienneté : barème années → taux appliqué au SMH annuel de la classe. */
  anciennete?: {
    seuil: number;
    plafond: number;
    /** Versée aussi aux cadres (la prime de branche ne l'est pas). */
    tousStatuts: boolean;
    barème: Record<number, number>;
    /** Par défaut incluse dans l'assiette SMH (docs/REGLES_METIER.md). */
    inclusDansSMH?: InclusionSmh;
  };
  /** Majorations comparées à celles de la convention (la plus favorable l'emporte). */
  majorations?: {
    nuit?: { posteNuit: number };
    dimanche?: number;
    heuresSupplementaires?: { majoration25: number; majoration50: number };
    forfaitJours?: { rachatJoursMajoration?: number };
  };
  primes?: PrimeDef[];
  /** Salaire réparti sur 13 mois, le 13e versé en `moisVersement`. */
  repartition13Mois?: { actif: boolean; moisVersement: number };
  labels?: { description?: string; tooltip?: string; tooltipHeader?: string };
  syndicatNom?: string;
  syndicatEmail?: string;
  /**
   * Dispositions de l'accord sans effet sur le calcul (congés, plages horaires, contingent,
   * articles substitués…), conservées pour la relecture juridique.
   */
  documentation?: Record<string, unknown>;
}

/** Déclare un accord : le type guide la saisie, le fichier est chargé automatiquement. */
export function defineAgreement(agreement: Agreement): Agreement {
  return agreement;
}

/** Mois de versement du 13e mois quand l'accord ne le précise pas (novembre). */
const MOIS_VERSEMENT_13E_DEFAUT = 11;

export function getMois13eVersement(agreement: Agreement | null | undefined): number {
  return agreement?.repartition13Mois?.moisVersement ?? MOIS_VERSEMENT_13E_DEFAUT;
}

/** Répartition 12 / 13 mois imposée par l'accord appliqué ; `null` sans accord. */
export function getNbMoisImpose(agreement: Agreement | null | undefined): 12 | 13 | null {
  const r = agreement?.repartition13Mois;
  return r ? (r.actif ? 13 : 12) : null;
}

export function getPrimes(agreement: Agreement | null | undefined): PrimeDef[] {
  return agreement?.primes ?? [];
}

export function resolvePrimeSemanticId(prime: PrimeDef): string {
  return prime.semanticId ?? prime.id;
}

/** Saisie de l'accord (`state.accordInputs[key]`), à défaut l'état global (`state[key]`). */
export function getAccordInput(state: Record<string, unknown>, key: string): unknown {
  const inputs = state['accordInputs'] as Record<string, unknown> | undefined;
  return inputs?.[key] ?? state[key];
}

/** Case cochée (booléen, ou chaîne `'true'` issue d'un état sérialisé). */
export function isFlagOn(v: unknown): boolean {
  return v === true || v === 'true';
}
