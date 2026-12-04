import type { ComputeContext } from '@/domain/types';

/** Contexte de calcul minimal pour tester le moteur élément par élément. */
export function makeCtx(overrides: Partial<ComputeContext> = {}): ComputeContext {
  return {
    state: {},
    tauxHoraireBase: 14,
    baseSMH: 22000,
    salaireBase: 22000,
    pointTerritorial: 5.9,
    classe: 3,
    activityRate: 1,
    configValues: {},
    ...overrides,
  };
}
