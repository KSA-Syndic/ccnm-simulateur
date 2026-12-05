import { CONFIG } from '../config';
import { isCadre } from '../classification/engine';
import { majorationDefs } from '../convention/catalog';
import { SEMANTIC_ID, type ComputeContext, type ComputeMode, type ElementDef } from '../types';
import { MOIS_LONGS } from '../utils/date';
import { roundToCents } from '../utils/rounding';
import {
  getAccordInput,
  getPrimes,
  isFlagOn,
  resolvePrimeSemanticId,
  type Agreement,
  type InclusionSmh,
  type PrimeDef,
} from './agreement';

const SUJETION = 'CCNM art. 140 (sujétion — hors assiette SMH)';
const MAJORATION_HS = 'CCNM art. 140 (majorations HS — hors assiette SMH)';

function accordMajorationDefs(agreement: Agreement): ElementDef[] {
  const m = agreement.majorations;
  if (!m) return [];
  const hs = m.heuresSupplementaires;
  const nom = agreement.nomCourt;
  return majorationDefs(
    'accord',
    {
      ...(m.nuit ? { nuit: m.nuit.posteNuit } : {}),
      ...(m.dimanche != null ? { dimanche: m.dimanche } : {}),
      ...(hs ? { heuresSup25: hs.majoration25, heuresSup50: hs.majoration50 } : {}),
    },
    (cle) =>
      ({
        nuit: { label: `Majoration nuit ${nom}`, sourceArticle: SUJETION },
        dimanche: { label: `Majoration dimanche ${nom}`, sourceArticle: SUJETION },
        heuresSup25: {
          label: `Majoration heures supplémentaires (+25%) ${nom}`,
          sourceArticle: MAJORATION_HS,
        },
        heuresSup50: {
          label: `Majoration heures supplémentaires (+50%) ${nom}`,
          sourceArticle: MAJORATION_HS,
        },
      })[cle],
  );
}

/**
 * Prime d'ancienneté de l'accord, comparée à celle de la branche. Par défaut incluse dans
 * l'assiette SMH : seule la prime de branche (CCNM art. 142) en est exclue (docs/REGLES_METIER.md).
 */
function accordAncienneteDef(agreement: Agreement): ElementDef | null {
  const anciennete = agreement.anciennete;
  if (!anciennete) return null;
  const surcharge = getPrimes(agreement).find(
    (p) => resolvePrimeSemanticId(p) === SEMANTIC_ID.PRIME_ANCIENNETE,
  );
  const inclusion = surcharge?.inclusDansSMH ?? anciennete.inclusDansSMH;
  const inclusDansSMH: InclusionSmh =
    inclusion === undefined
      ? true
      : inclusion === 'ifSuperiorToConvention'
        ? inclusion
        : inclusion === true;
  return {
    id: 'primeAnciennete',
    semanticId: SEMANTIC_ID.PRIME_ANCIENNETE,
    kind: 'prime',
    source: 'accord',
    valueKind: 'pourcentage',
    label: surcharge?.label.trim() || `Prime ancienneté ${agreement.nomCourt}`,
    inclusDansSMH,
    activation: (ctx) =>
      (anciennete.tousStatuts || !isCadre(ctx.classe)) &&
      Number(ctx.state['anciennete'] ?? 0) >= anciennete.seuil,
    computeMode: {
      mode: 'pourcentageXbase',
      taux: { ref: 'bareme', table: anciennete.barème },
      base: { ref: 'context', key: 'baseSMH' },
    },
  };
}

/**
 * Une prime incluse dans l'assiette SMH est toujours versée, sinon il faut cocher sa case ;
 * une prime forfaitaire peut en plus exiger des années d'ancienneté révolues.
 */
function primeActivation(prime: PrimeDef): (ctx: ComputeContext) => boolean {
  const cond = prime.conditionAnciennete;
  const seuil =
    prime.valueType === 'montant' &&
    cond?.type === 'annees_revolues' &&
    typeof cond.annees === 'number'
      ? cond.annees
      : null;
  return (ctx) => {
    if (prime.inclusDansSMH !== true && !isFlagOn(getAccordInput(ctx.state, prime.stateKeyActif))) {
      return false;
    }
    if (seuil == null) return true;
    const anc = Number(ctx.state['anciennete']);
    return (Number.isFinite(anc) ? anc : 0) >= seuil;
  };
}

function primeComputeMode(prime: PrimeDef): ComputeMode {
  const heuresParDefaut = prime.defaultHeures ?? CONFIG.DUREE_LEGALE_HEURES_MOIS;
  switch (prime.valueType) {
    case 'horaire':
      return {
        mode: 'unitesXmontant',
        unites: prime.autoHeures
          ? { ref: 'constant', value: roundToCents(heuresParDefaut) }
          : prime.stateKeyHeures
            ? { ref: 'accordInputOrState', key: prime.stateKeyHeures }
            : { ref: 'constant', value: 0 },
        montant: { ref: 'constant', value: prime.valeurAccord || 0 },
        ...(prime.prorataActivite === true ? { prorataActivite: true } : {}),
      };
    case 'montant':
      return { mode: 'montantFixe', montant: { ref: 'constant', value: prime.valeurAccord } };
    case 'majorationHoraire':
      return {
        mode: 'heuresXtaux',
        heures: prime.stateKeyHeures
          ? {
              ref: 'accordInputOrState',
              key: prime.stateKeyHeures,
              // Champ vide : les heures affichées dans le formulaire (resolvePrimeDefaultHours).
              defaultIfMissing: prime.defaultHeures ?? 0,
            }
          : { ref: 'constant', value: 0 },
        taux: { ref: 'constant', value: prime.valeurAccord },
        base: { ref: 'context', key: 'tauxHoraireBase' },
        majorationSeule: true,
      };
  }
}

function primeDefToElementDef(prime: PrimeDef): ElementDef {
  const m = prime.moisVersement;
  return {
    id: prime.id,
    semanticId: resolvePrimeSemanticId(prime),
    kind: 'prime',
    source: 'accord',
    valueKind: prime.valueType,
    label: m != null && m >= 1 && m <= 12 ? `${prime.label} (${MOIS_LONGS[m - 1]})` : prime.label,
    computeMode: primeComputeMode(prime),
    activation: primeActivation(prime),
    stateKeyActif: prime.stateKeyActif,
    ...(prime.stateKeyHeures !== undefined ? { stateKeyHeures: prime.stateKeyHeures } : {}),
    ...(prime.inclusDansSMH !== undefined ? { inclusDansSMH: prime.inclusDansSMH } : {}),
    ...(prime.tooltip ? { tooltip: prime.tooltip } : {}),
    ...(prime.sourceArticle !== undefined ? { sourceArticle: prime.sourceArticle } : {}),
    ...(prime.conditionTexte !== undefined ? { conditionTexte: prime.conditionTexte } : {}),
    ...(m !== undefined ? { moisVersement: m } : {}),
    ...(prime.remplaceConvention === true ? { replacesConvention: true } : {}),
  };
}

const defsCache = new WeakMap<Agreement, readonly ElementDef[]>();

/** Éléments de l'accord (majorations, ancienneté, primes) ; construits une fois par accord. */
export function getAccordDefsForRemuneration(agreement: Agreement): readonly ElementDef[] {
  let defs = defsCache.get(agreement);
  if (!defs) {
    const anciennete = accordAncienneteDef(agreement);
    defs = [
      ...accordMajorationDefs(agreement),
      ...(anciennete ? [anciennete] : []),
      ...getPrimes(agreement)
        .filter((p) => resolvePrimeSemanticId(p) !== SEMANTIC_ID.PRIME_ANCIENNETE)
        .map(primeDefToElementDef),
    ];
    defsCache.set(agreement, defs);
  }
  return defs;
}

/** Sémantiques nationales remplacées par l'accord (masquées dans le formulaire convention). */
export function getSemantiquesRemplaceesParAccord(
  agreement: Agreement | null,
): ReadonlySet<string> {
  return new Set(
    getPrimes(agreement)
      .filter((p) => p.remplaceConvention === true)
      .map(resolvePrimeSemanticId),
  );
}
