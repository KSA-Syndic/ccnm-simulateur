import type { Agreement } from '../agreements/interface';

export const SEMANTIC_ID = {
  PRIME_ANCIENNETE: 'primeAnciennete',
  PRIME_EQUIPE: 'primeEquipe',
  PRIME_VACANCES: 'primeVacances',
  PRIME_ASTREINTE_DISPONIBILITE: 'primeAstreinteDisponibilite',
  PRIME_ASTREINTE_PERIODE_REPOS_QUOTIDIEN: 'primeAstreintePeriodeReposQuotidien',
  PRIME_ASTREINTE_PERIODE_JOUR_REPOS: 'primeAstreintePeriodeJourRepos',
  PRIME_PANIER_NUIT: 'primePanierNuit',
  PRIME_INVENTION_BREVETABLE: 'primeInventionBrevetable',
  PRIME_HABILLAGE_DESHABILLAGE: 'primeHabillageDeshabillage',
  PRIME_DEPLACEMENT_PRO: 'primeDeplacementProfessionnel',
  MAJORATION_NUIT: 'majorationNuit',
  MAJORATION_DIMANCHE: 'majorationDimanche',
  MAJORATION_HEURES_SUP_25: 'majorationHeuresSup25',
  MAJORATION_HEURES_SUP_50: 'majorationHeuresSup50',
  MAJORATION_INTERVENTION_ASTREINTE: 'majorationInterventionAstreinte',
  FORFAIT_HEURES: 'forfaitHeures',
  FORFAIT_JOURS: 'forfaitJours',
  RACHAT_JOURS_REPOS_FORFAIT: 'rachatJoursForfait',
} as const;

export type SemanticId = (typeof SEMANTIC_ID)[keyof typeof SEMANTIC_ID] | string;

/** Valeur d'entrée d'une formule. */
export type ComputeRef =
  | { ref: 'constant'; value: number }
  | { ref: 'context'; key: 'tauxHoraireBase' | 'baseSMH' }
  | { ref: 'state'; key: string }
  /** Saisie de l'accord (`accordInputs`), à défaut l'état global ; `defaultIfMissing` si vide. */
  | { ref: 'accordInputOrState'; key: string; defaultIfMissing?: number }
  /** Barème indexé sur l'ancienneté, plafonnée au plafond de l'accord. */
  | { ref: 'bareme'; table: Record<number, number> }
  /** Heures sup. de la tranche 25 % ou 50 % (seuil mensuel conventionnel). */
  | { ref: 'heuresSupTranche'; stateKeyHeures: string; seuilMensuel: number; tranche: '25' | '50' };

/** Formule d'un élément ; montants mensuels annualisés (×12) sauf mention contraire. */
export type ComputeMode =
  | {
      mode: 'heuresXtaux';
      heures: ComputeRef;
      taux: ComputeRef;
      base: ComputeRef;
      /** `true` : heures × base × taux (majoration seule). Sinon : heures × base × (1 + taux). */
      majorationSeule?: boolean;
    }
  /** Base déjà annuelle × taux. */
  | { mode: 'pourcentageXbase'; taux: ComputeRef; base: ComputeRef }
  | {
      mode: 'unitesXmontant';
      unites: ComputeRef;
      montant: ComputeRef;
      /** Unités proratisées au taux d'activité (temps partiel). */
      prorataActivite?: boolean;
      /** Montant déjà annuel (ex. inventions brevetables) : pas de ×12. */
      forfaitAnnuel?: boolean;
    }
  /** Périodes/mois × coefficient × taux horaire de base (astreintes hors TTE). */
  | { mode: 'periodesIndemniteSmh'; periodes: ComputeRef; coefficientSmhParPeriode: number }
  /** Montant annuel fixe. */
  | { mode: 'montantFixe'; montant: ComputeRef }
  | {
      mode: 'postesXdureeXtaux';
      postes: ComputeRef;
      dureeMinutes: ComputeRef;
      taux: ComputeRef;
      /** Postes proratisés au taux d'activité (temps partiel). */
      prorataActivite?: boolean;
    }
  | { mode: 'custom'; compute: (ctx: ComputeContext) => number };

export interface ElementDef {
  id: string;
  semanticId: SemanticId;
  kind: 'prime' | 'majoration' | 'forfait';
  source: 'convention' | 'accord';
  valueKind: 'horaire' | 'montant' | 'pourcentage' | 'majorationHoraire';
  label: string;
  computeMode: ComputeMode;
  /** Condition d'activation. À défaut : case `stateKeyActif` cochée ; un élément d'accord sans case est inactif. */
  activation?: (ctx: ComputeContext) => boolean;
  /** L'élément d'accord remplace celui de la convention (sinon : le plus favorable des deux). */
  replacesConvention?: boolean;
  inclusDansSMH?: boolean | 'ifSuperiorToConvention';
  stateKeyActif?: string;
  stateKeyHeures?: string;
  sourceArticle?: string;
  conditionTexte?: string;
  tooltip?: string;
  /** Prime d'accord versée un mois donné (1 à 12). */
  moisVersement?: number;
  /** Taux ou montant modifiable dans le formulaire (`nationalPrimeOverrides`). */
  allowUserOverride?: boolean;
}

export interface ComputeContext {
  state: Record<string, unknown>;
  /** Taux horaire de base du minimum (SMH) : base des formules horaires et du taux affiché. */
  tauxHoraireBase: number;
  baseSMH: number;
  pointTerritorial: number;
  classe: number;
  activityRate: number;
  agreement?: Agreement | undefined;
}

export interface ElementResult {
  amount: number;
  label: string;
  kind: 'prime' | 'majoration' | 'forfait';
  source: 'convention' | 'accord';
  semanticId: SemanticId;
  sourceArticle?: string | undefined;
  conditionTexte?: string | undefined;
  tooltip?: string | undefined;
  inclusDansSMH: boolean | 'ifSuperiorToConvention';
}
