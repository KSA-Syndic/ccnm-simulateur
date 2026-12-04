import { describe, expect, it } from 'vitest';
import '@/accords';
import { getAgreement } from '@/domain/agreements/registry';
import { getAccordDefsForRemuneration } from '@/domain/agreements/elementDefs';
import { applyPrimeOverrides } from '@/domain/remuneration/overrides';
import { SEMANTIC_ID } from '@/domain/types';

describe('applyPrimeOverrides (primes d’accord)', () => {
  it('surcharge le taux majoration horaire accord', () => {
    const doc = getAgreement('kuhn')!;
    const defs = getAccordDefsForRemuneration(doc);
    const maj = defs.find((d) => d.semanticId === 'majorationNuitPosteMatin');
    expect(maj?.computeMode).toMatchObject({ mode: 'heuresXtaux' });

    const patched = applyPrimeOverrides(defs, {
      majorationNuitPosteMatin: 0.2,
    });
    const updated = patched.find((d) => d.semanticId === 'majorationNuitPosteMatin');
    const mode = updated?.computeMode as { taux?: { value?: number } };
    expect(mode.taux?.value).toBe(0.2);
  });

  it('surcharge le montant horaire prime équipe', () => {
    const doc = getAgreement('kuhn')!;
    const defs = getAccordDefsForRemuneration(doc);
    const patched = applyPrimeOverrides(defs, {
      [SEMANTIC_ID.PRIME_EQUIPE]: 0.9,
    });
    const pe = patched.find((d) => d.semanticId === SEMANTIC_ID.PRIME_EQUIPE);
    const mode = pe?.computeMode as { montant?: { value?: number } };
    expect(mode.montant?.value).toBe(0.9);
  });
});
