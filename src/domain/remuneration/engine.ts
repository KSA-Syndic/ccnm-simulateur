import Decimal from 'decimal.js';
import {
  produit,
  quotient,
  roundHourlyRate,
  roundToCents,
  annualFromMonthly,
  toFiniteNumber,
} from '../utils/rounding';
import { getSmhHourlyBaseRate, resolveActivityRate } from './rates';
import { applySmhInclusionPolicy, applySmhInclusionPolicyToResult } from './smhConformity';
import { getAccordInput, isFlagOn, type Agreement } from '../agreements/agreement';
import type { ComputeRef, ComputeMode, ComputeContext, ElementDef, ElementResult } from '../types';

export function resolveRef(ref: ComputeRef, ctx: ComputeContext): number {
  switch (ref.ref) {
    case 'constant':
      return toFiniteNumber(ref.value);
    case 'context':
      return toFiniteNumber(ctx[ref.key]);
    case 'state':
      return toFiniteNumber(ctx.state[ref.key]);
    case 'accordInputOrState': {
      const raw = getAccordInput(ctx.state, ref.key);
      if (raw == null || raw === '') return toFiniteNumber(ref.defaultIfMissing ?? 0);
      const n = Number(raw);
      return Number.isFinite(n) ? n : 0;
    }
    case 'heuresSupTranche': {
      const total = toFiniteNumber(ctx.state[ref.stateKeyHeures]);
      return ref.tranche === '25'
        ? Math.min(Math.max(total, 0), ref.seuilMensuel)
        : Math.max(total - ref.seuilMensuel, 0);
    }
    case 'bareme':
      return resolveBareme(ref.table, ctx);
  }
}

const baremeKeysCache = new WeakMap<Record<number, number>, readonly number[]>();

/** Clés d'un barème par ordre décroissant (barèmes immuables : calculées une fois). */
function sortedBaremeKeys(table: Record<number, number>): readonly number[] {
  let keys = baremeKeysCache.get(table);
  if (!keys) {
    keys = Object.keys(table)
      .map(Number)
      .filter((k) => !Number.isNaN(k))
      .sort((a, b) => b - a);
    baremeKeysCache.set(table, keys);
  }
  return keys;
}

/** Taux du barème pour l'ancienneté (plafonnée par l'accord) : palier exact, sinon palier inférieur. */
function resolveBareme(table: Record<number, number>, ctx: ComputeContext): number {
  const anciennete = toFiniteNumber(ctx.state['anciennete']);
  const key = Math.min(anciennete, ctx.agreement?.anciennete?.plafond ?? 0);
  if (table[key] !== undefined) return toFiniteNumber(table[key]);
  for (const k of sortedBaremeKeys(table)) {
    if (k <= key) return toFiniteNumber(table[k]);
  }
  return 0;
}

export function computeElement(def: ElementDef, ctx: ComputeContext): ElementResult {
  const zero: ElementResult = {
    amount: 0,
    label: def.label,
    kind: def.kind,
    source: def.source,
    semanticId: def.semanticId,
    inclusDansSMH: applySmhInclusionPolicy(
      def,
      def.inclusDansSMH === 'ifSuperiorToConvention'
        ? 'ifSuperiorToConvention'
        : def.inclusDansSMH === true,
    ),
  };
  if (!isActivated(def, ctx)) return zero;

  const amount = executeComputeMode(def.computeMode, ctx);
  return {
    ...zero,
    amount: Number.isFinite(amount) ? amount : 0,
    sourceArticle: def.sourceArticle,
    conditionTexte: def.conditionTexte,
    tooltip: def.tooltip,
  };
}

function executeComputeMode(mode: ComputeMode, ctx: ComputeContext): number {
  switch (mode.mode) {
    case 'heuresXtaux': {
      const taux = resolveRef(mode.taux, ctx);
      const mult = mode.majorationSeule === true ? new Decimal(taux) : new Decimal(1).plus(taux);
      const monthly = new Decimal(resolveRef(mode.heures, ctx))
        .times(resolveRef(mode.base, ctx))
        .times(mult);
      return annualFromMonthly(monthly.toNumber());
    }
    case 'pourcentageXbase':
      return roundToCents(
        new Decimal(resolveRef(mode.base, ctx)).times(resolveRef(mode.taux, ctx)).toNumber(),
      );
    case 'unitesXmontant': {
      let unites = resolveRef(mode.unites, ctx);
      if (mode.prorataActivite) unites = applyProrataActivite(unites, ctx);
      const raw = new Decimal(unites).times(resolveRef(mode.montant, ctx)).toNumber();
      return mode.forfaitAnnuel === true ? roundToCents(raw) : annualFromMonthly(raw);
    }
    case 'periodesIndemniteSmh': {
      const monthly = new Decimal(resolveRef(mode.periodes, ctx))
        .times(mode.coefficientSmhParPeriode)
        .times(ctx.tauxHoraireBase);
      return annualFromMonthly(monthly.toNumber());
    }
    case 'montantFixe':
      return roundToCents(resolveRef(mode.montant, ctx));
    case 'postesXdureeXtaux': {
      let postes = resolveRef(mode.postes, ctx);
      if (mode.prorataActivite) postes = applyProrataActivite(postes, ctx);
      const heuresParPoste = quotient(resolveRef(mode.dureeMinutes, ctx), 60);
      const monthly = new Decimal(postes).times(heuresParPoste).times(resolveRef(mode.taux, ctx));
      return annualFromMonthly(monthly.toNumber());
    }
    case 'custom':
      return mode.compute(ctx);
  }
}

export interface ResolvedElement {
  result: ElementResult;
  def: ElementDef;
  origin: 'convention' | 'accord';
}

/**
 * `inclusDansSMH: 'ifSuperiorToConvention'` : dans l'assiette SMH seulement si le montant
 * de l'accord dépasse celui de la convention.
 */
function normalizeIfSuperiorSmhResult(
  result: ElementResult,
  origin: 'convention' | 'accord',
  ctx: ComputeContext,
  conventionDef: ElementDef | undefined,
  conventionAmount?: number,
): ElementResult {
  if (result.inclusDansSMH !== 'ifSuperiorToConvention') return result;
  if (origin !== 'accord') return { ...result, inclusDansSMH: false };
  const conv = conventionAmount ?? (conventionDef ? computeElement(conventionDef, ctx).amount : 0);
  return applySmhInclusionPolicyToResult({ ...result, inclusDansSMH: result.amount > conv });
}

/**
 * Éléments retenus, convention et accord confondus : pour une même sémantique, l'accord
 * remplace la convention s'il le déclare, sinon le montant le plus favorable l'emporte.
 */
export function resolveBySubstitution(
  conventionDefs: readonly ElementDef[],
  accordDefs: readonly ElementDef[],
  ctx: ComputeContext,
): ResolvedElement[] {
  const bySemanticId = new Map<string, { convention?: ElementDef; accord?: ElementDef }>();
  for (const def of conventionDefs) {
    bySemanticId.set(def.semanticId, { ...bySemanticId.get(def.semanticId), convention: def });
  }
  for (const def of accordDefs) {
    bySemanticId.set(def.semanticId, { ...bySemanticId.get(def.semanticId), accord: def });
  }

  const results: ResolvedElement[] = [];
  const keep = (def: ElementDef, origin: 'convention' | 'accord', result: ElementResult) => {
    if (result.amount > 0) results.push({ result, def, origin });
  };

  for (const { convention, accord } of bySemanticId.values()) {
    if (!accord) {
      if (convention) {
        const r = computeElement(convention, ctx);
        keep(
          convention,
          'convention',
          normalizeIfSuperiorSmhResult(r, 'convention', ctx, convention),
        );
      }
      continue;
    }
    if (!convention || accord.replacesConvention) {
      const r = computeElement(accord, ctx);
      keep(accord, 'accord', normalizeIfSuperiorSmhResult(r, 'accord', ctx, convention));
      continue;
    }
    const rConv = computeElement(convention, ctx);
    const rAcc = computeElement(accord, ctx);
    if (rAcc.amount > rConv.amount) {
      keep(
        accord,
        'accord',
        normalizeIfSuperiorSmhResult(rAcc, 'accord', ctx, convention, rConv.amount),
      );
    } else {
      keep(
        convention,
        'convention',
        normalizeIfSuperiorSmhResult(rConv, 'convention', ctx, convention),
      );
    }
  }
  return results;
}

export function buildComputeContext(
  state: Record<string, unknown>,
  baseSMH: number,
  classe: number,
  agreement?: Agreement,
): ComputeContext {
  const baseSMHFull = toFiniteNumber(state['baseSMHFull'] ?? baseSMH);
  return {
    state,
    tauxHoraireBase: roundHourlyRate(getSmhHourlyBaseRate(baseSMHFull)),
    baseSMH,
    pointTerritorial: toFiniteNumber(state['pointTerritorial']),
    classe,
    activityRate: resolveActivityRate(state['travailTempsPartiel'] === true, state['tauxActivite']),
    agreement,
  };
}

function isActivated(def: ElementDef, ctx: ComputeContext): boolean {
  if (def.activation) return def.activation(ctx);
  if (def.stateKeyActif) return isFlagOn(getAccordInput(ctx.state, def.stateKeyActif));
  return def.source !== 'accord';
}

/** Quantité mensuelle proratisée au taux d'activité (temps partiel). */
export function applyProrataActivite(qty: number, ctx: ComputeContext): number {
  const r = ctx.activityRate;
  const prorata = Number.isFinite(r) && r > 0 ? r : 1;
  return Math.max(0, produit(qty, prorata));
}
