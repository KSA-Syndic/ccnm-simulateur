import type { Agreement } from './agreement';

const agreements = new Map<string, Agreement>();

export function registerAgreement(agreement: Agreement): void {
  if (agreements.has(agreement.id)) {
    throw new Error(`Accord « ${agreement.id} » déclaré deux fois.`);
  }
  agreements.set(agreement.id, agreement);
}

export function getAgreement(id: string): Agreement | null {
  return agreements.get(id) ?? null;
}

export function listAgreements(): Agreement[] {
  return [...agreements.values()];
}

/** Accord effectivement appliqué : chargé (URL / registre) et activé (« Appliquer l'accord »). */
export function resolveActiveAgreement(sel: {
  accordActif: boolean;
  activeAccordId: string | null;
}): Agreement | null {
  return sel.accordActif && sel.activeAccordId ? getAgreement(sel.activeAccordId) : null;
}
