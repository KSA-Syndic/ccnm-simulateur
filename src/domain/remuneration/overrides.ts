import type { ComputeMode, ElementDef } from '../types';
import {
  getNationalModalityOverrideKindBySemanticId,
  type NationalModalityOverrideKind,
} from '../convention/nationalModalityRegistry';

/** Formule nationale avec la valeur saisie à la place du barème (cible fixée par le registre). */
function patchNational(
  mode: ComputeMode,
  kind: NationalModalityOverrideKind,
  value: number,
): ComputeMode {
  if (kind === 'heuresXtaux.taux' && mode.mode === 'heuresXtaux') {
    return { ...mode, taux: { ref: 'constant', value } };
  }
  if (kind === 'heuresXtaux.base' && mode.mode === 'heuresXtaux') {
    return { ...mode, base: { ref: 'constant', value }, taux: { ref: 'constant', value: 0 } };
  }
  if (kind === 'unitesXmontant.montant' && mode.mode === 'unitesXmontant') {
    return { ...mode, montant: { ref: 'constant', value } };
  }
  return mode;
}

/** Formule d'accord avec la valeur saisie à la place du taux ou du montant de l'accord. */
function patchAccord(mode: ComputeMode, value: number): ComputeMode {
  if (mode.mode === 'heuresXtaux' && mode.taux.ref === 'constant') {
    return { ...mode, taux: { ref: 'constant', value } };
  }
  if (mode.mode === 'unitesXmontant' && mode.montant.ref === 'constant') {
    return { ...mode, montant: { ref: 'constant', value } };
  }
  return mode;
}

/**
 * Applique les taux et montants saisis dans le formulaire (`nationalPrimeOverrides`, par
 * sémantique) : modalités nationales qui l'autorisent, primes d'accord à valeur fixe.
 */
export function applyPrimeOverrides(
  defs: readonly ElementDef[],
  overrides: Record<string, unknown> | undefined,
): readonly ElementDef[] {
  if (!overrides || Object.keys(overrides).length === 0) return defs;
  const kindBySemantic = getNationalModalityOverrideKindBySemanticId();

  return defs.map((def) => {
    const value = Number(overrides[def.semanticId]);
    if (!Number.isFinite(value) || value < 0) return def;
    let mode = def.computeMode;
    if (def.source === 'accord') {
      mode = patchAccord(mode, value);
    } else {
      const kind = kindBySemantic.get(def.semanticId);
      if (def.allowUserOverride === true && kind) mode = patchNational(mode, kind, value);
    }
    return mode === def.computeMode ? def : { ...def, computeMode: mode };
  });
}
