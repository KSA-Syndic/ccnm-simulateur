import { CONFIG } from '../config';
import { SEMANTIC_ID, type ComputeContext, type ComputeRef, type ElementDef } from '../types';
import { annualFromMonthly, produit, quotient, roundToEuro } from '../utils/rounding';
import { isCadre } from '../classification/engine';
import { buildNationalModalityElementDefs } from './nationalModalityRegistry';
import { isFlagOn } from '../agreements/agreement';

type Source = 'convention';
const SRC: Source = 'convention';

export function getConventionPrimeDefs(): ElementDef[] {
  return [
    {
      id: 'primeAnciennete',
      semanticId: SEMANTIC_ID.PRIME_ANCIENNETE,
      kind: 'prime',
      source: SRC,
      valueKind: 'horaire',
      label: "Prime d'ancienneté conventionnelle",
      computeMode: {
        mode: 'custom',
        /** Mensuel = point × taux(classe) × min(ancienneté, plafond) × prorata, annualisé. */
        compute: (ctx: ComputeContext) => {
          if (isCadre(ctx.classe)) return 0;
          const anciennete = Number(ctx.state['anciennete']) || 0;
          if (anciennete < CONFIG.ANCIENNETE.seuil) return 0;
          const anneesPrime = Math.min(anciennete, CONFIG.ANCIENNETE.plafond);
          const tauxClasse = CONFIG.TAUX_ANCIENNETE[ctx.classe] ?? 0;
          const prorata = ctx.activityRate > 0 ? ctx.activityRate : 1;
          return annualFromMonthly(produit(ctx.pointTerritorial, tauxClasse, anneesPrime, prorata));
        },
      },
      inclusDansSMH: CONFIG.ANCIENNETE.inclusDansSMH,
      activation: (ctx) =>
        !isCadre(ctx.classe) && Number(ctx.state['anciennete'] ?? 0) >= CONFIG.ANCIENNETE.seuil,
      sourceArticle:
        'CCNM Art. 142-143 ; art. 140 (prime d’ancienneté de branche hors assiette SMH)',
      conditionTexte: `Prime d'ancienneté dès ${CONFIG.ANCIENNETE.seuil} ans, plafond ${CONFIG.ANCIENNETE.plafond} ans. Non-cadres uniquement (convention).`,
      tooltip: 'Point territorial × taux de la classe × ancienneté × 12.',
    },
    {
      id: 'primeEquipe',
      semanticId: SEMANTIC_ID.PRIME_EQUIPE,
      kind: 'prime',
      source: SRC,
      valueKind: 'horaire',
      label: "Prime d'équipe conventionnelle",
      computeMode: {
        mode: 'postesXdureeXtaux',
        postes: { ref: 'constant', value: CONFIG.PRIME_EQUIPE_POSTES_MENSUELS_DEFAUT },
        dureeMinutes: { ref: 'constant', value: CONFIG.PRIME_EQUIPE_MINUTES_PAR_POSTE },
        taux: { ref: 'context', key: 'tauxHoraireBase' },
        prorataActivite: true,
      },
      stateKeyActif: 'travailEquipe',
      inclusDansSMH: false,
      activation: (ctx) =>
        !isCadre(ctx.classe) &&
        (isFlagOn(ctx.state['travailEquipe']) ||
          (ctx.state['accordInputs'] as Record<string, unknown> | undefined)?.['travailEquipe'] ===
            true),
      sourceArticle: 'CCNM Art. 145 ; art. 140 (équipes successives — hors assiette SMH)',
      conditionTexte: "Prime d'équipe calculée sur la base horaire de référence.",
      tooltip: `${CONFIG.PRIME_EQUIPE_MINUTES_PAR_POSTE} min du taux horaire de base par poste. ${CONFIG.PRIME_EQUIPE_POSTES_MENSUELS_DEFAUT} postes/mois.`,
    },
    ...buildNationalModalityElementDefs(),
  ];
}

const HS_SEUIL = CONFIG.HEURES_SUP_TRANCHE_1_MENSUELLES;

type MajorationCle = 'nuit' | 'dimanche' | 'heuresSup25' | 'heuresSup50';
type MajorationTextes = Pick<ElementDef, 'label' | 'sourceArticle' | 'conditionTexte'>;

const SUJETION = 'CCNM art. 140 (sujétion — hors assiette SMH)';
const MAJORATION_HS = 'CCNM art. 140 (majorations HS — hors assiette SMH)';
const pct = (taux: number) => Math.round(taux * 100);

/**
 * Majorations horaires (nuit, dimanche, heures sup.) : mêmes règles d'activation et de calcul
 * pour la convention et les accords ; seuls les taux et les textes changent. Hors assiette SMH.
 */
export function majorationDefs(
  source: ElementDef['source'],
  taux: Partial<Record<MajorationCle, number>>,
  textes: (cle: MajorationCle, taux: number) => MajorationTextes,
): ElementDef[] {
  const def = (
    cle: MajorationCle,
    id: string,
    semanticId: string,
    heures: ComputeRef,
    extra: Partial<ElementDef>,
  ): ElementDef[] => {
    const t = taux[cle];
    if (t == null) return [];
    return [
      {
        id,
        semanticId,
        kind: 'majoration',
        source,
        valueKind: 'pourcentage',
        ...textes(cle, t),
        computeMode: {
          mode: 'heuresXtaux',
          heures,
          taux: { ref: 'constant', value: t },
          base: { ref: 'context', key: 'tauxHoraireBase' },
          majorationSeule: true,
        },
        inclusDansSMH: false,
        ...extra,
      },
    ];
  };
  const heuresSup = (tranche: '25' | '50'): ComputeRef => ({
    ref: 'heuresSupTranche',
    stateKeyHeures: 'heuresSup',
    seuilMensuel: HS_SEUIL,
    tranche,
  });
  const hs = { stateKeyActif: 'travailHeuresSup', stateKeyHeures: 'heuresSup' };
  return [
    ...def(
      'nuit',
      'majorationNuit',
      SEMANTIC_ID.MAJORATION_NUIT,
      { ref: 'state', key: 'heuresNuit' },
      {
        activation: (ctx) =>
          String(ctx.state['typeNuit'] ?? 'aucun') !== 'aucun' &&
          Number(ctx.state['heuresNuit'] ?? 0) > 0,
      },
    ),
    ...def(
      'dimanche',
      'majorationDimanche',
      SEMANTIC_ID.MAJORATION_DIMANCHE,
      { ref: 'state', key: 'heuresDimanche' },
      {
        activation: (ctx) =>
          ctx.state['travailDimanche'] === true && Number(ctx.state['heuresDimanche'] ?? 0) > 0,
      },
    ),
    ...def(
      'heuresSup25',
      'majorationHeuresSup25',
      SEMANTIC_ID.MAJORATION_HEURES_SUP_25,
      heuresSup('25'),
      hs,
    ),
    ...def(
      'heuresSup50',
      'majorationHeuresSup50',
      SEMANTIC_ID.MAJORATION_HEURES_SUP_50,
      heuresSup('50'),
      hs,
    ),
  ];
}

const TEXTES_CONVENTION: Record<MajorationCle, (taux: number) => MajorationTextes> = {
  nuit: (t) => ({
    label: 'Majoration de nuit conventionnelle',
    sourceArticle: SUJETION,
    conditionTexte: `+${pct(t)}% du taux horaire (heures mensuelles × base × taux, annualisées).`,
  }),
  dimanche: (t) => ({
    label: 'Majoration du dimanche conventionnelle',
    sourceArticle: 'CCNM',
    conditionTexte: `+${pct(t)}% du taux horaire de base du minimum (SMH), comme les autres sujétions : heures mensuelles × base × taux, annualisées.`,
  }),
  heuresSup25: () => ({
    label: 'Majoration heures supplémentaires (+25%)',
    sourceArticle: MAJORATION_HS,
    conditionTexte: `Majoration sur la 1re tranche d'heures supplémentaires (jusqu'à ${HS_SEUIL} h/mois) : heures mensuelles × taux × +25 %, annualisées sur 12 mois.`,
  }),
  heuresSup50: () => ({
    label: 'Majoration heures supplémentaires (+50%)',
    sourceArticle: MAJORATION_HS,
    conditionTexte: `Majoration sur le reliquat d'heures supplémentaires (au-delà de ${HS_SEUIL} h/mois) : heures mensuelles × taux × +50 %, annualisées sur 12 mois.`,
  }),
};

export function getConventionMajorationDefs(): ElementDef[] {
  const m = CONFIG.MAJORATIONS_CCN;
  return majorationDefs(
    'convention',
    { nuit: m.nuit, dimanche: m.dimanche, heuresSup25: m.heuresSup25, heuresSup50: m.heuresSup50 },
    (cle, t) => TEXTES_CONVENTION[cle](t),
  );
}

function getConventionForfaitDefs(): ElementDef[] {
  const forfaits = CONFIG.FORFAITS;
  const seuilCadre = CONFIG.SEUIL_CADRE;
  const actifHeures = (ctx: ComputeContext) =>
    ctx.classe >= seuilCadre && String(ctx.state['forfait'] ?? '35h') === 'heures';
  const actifJours = (ctx: ComputeContext) =>
    ctx.classe >= seuilCadre && String(ctx.state['forfait'] ?? '35h') === 'jours';
  return [
    {
      id: 'forfaitHeures',
      semanticId: SEMANTIC_ID.FORFAIT_HEURES,
      kind: 'forfait',
      source: SRC,
      valueKind: 'pourcentage',
      label: `Forfait Heures (+${Math.round(forfaits.heures * 100)}%)`,
      activation: actifHeures,
      inclusDansSMH: true,
      computeMode: {
        mode: 'pourcentageXbase',
        taux: { ref: 'constant', value: forfaits.heures },
        base: { ref: 'context', key: 'baseSMH' },
      },
    },
    {
      id: 'forfaitJours',
      semanticId: SEMANTIC_ID.FORFAIT_JOURS,
      kind: 'forfait',
      source: SRC,
      valueKind: 'pourcentage',
      label: `Forfait Jours (+${Math.round(forfaits.jours * 100)}%)`,
      activation: actifJours,
      inclusDansSMH: true,
      computeMode: {
        mode: 'pourcentageXbase',
        taux: { ref: 'constant', value: forfaits.jours },
        base: { ref: 'context', key: 'baseSMH' },
      },
    },
  ];
}

function computeRachatJoursReposForfait(ctx: ComputeContext): number {
  const ref = CONFIG.FORFAIT_JOURS_REFERENCE;
  if (!(ref > 0)) return 0;
  const jours = Number(ctx.state['joursSupForfait']) || 0;
  if (jours <= 0) return 0;
  const accordRateRaw = ctx.agreement?.majorations?.forfaitJours?.rachatJoursMajoration;
  const accordRate = Number(accordRateRaw);
  const minimum = CONFIG.FORFAIT_JOURS_RACHAT_MAJORATION_MIN;
  const majoration = Number.isFinite(accordRate) ? Math.max(minimum, accordRate) : minimum;
  return roundToEuro(produit(quotient(ctx.baseSMH, ref), jours, 1 + majoration));
}

/** Rachat de jours de repos (forfait jours, cadres). */
function getConventionRachatJoursReposForfaitDef(): ElementDef {
  const seuilCadre = CONFIG.SEUIL_CADRE;
  return {
    id: 'rachatJoursForfait',
    semanticId: SEMANTIC_ID.RACHAT_JOURS_REPOS_FORFAIT,
    kind: 'prime',
    source: SRC,
    valueKind: 'montant',
    label: 'Rachat jours de repos forfait jours',
    inclusDansSMH: false,
    activation: (ctx) =>
      ctx.classe >= seuilCadre &&
      String(ctx.state['forfait'] ?? '35h') === 'jours' &&
      ctx.state['travailJoursSupForfait'] === true &&
      Number(ctx.state['joursSupForfait'] ?? 0) > 0,
    computeMode: {
      mode: 'custom',
      compute: (ctx) => computeRachatJoursReposForfait(ctx),
    },
    sourceArticle: 'Code du travail L.3121-59',
    conditionTexte:
      'Indemnisation des jours travaillés au-delà du contingent conventionnel (forfait jours) ; majoration minimale paramétrée (accord le cas échéant).',
  };
}

let conventionDefsCache: readonly ElementDef[] | null = null;

/** Définitions conventionnelles (dérivées de `CONFIG`, immuables) — construites une seule fois. */
export function getAllConventionDefs(): readonly ElementDef[] {
  conventionDefsCache ??= [
    ...getConventionPrimeDefs(),
    ...getConventionMajorationDefs(),
    ...getConventionForfaitDefs(),
    getConventionRachatJoursReposForfaitDef(),
  ];
  return conventionDefsCache;
}
