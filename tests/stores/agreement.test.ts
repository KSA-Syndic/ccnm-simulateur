import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/accords';
import { setActivePinia } from 'pinia';
import { useAgreementStore } from '@/stores/agreement';
import { createFreshPinia } from '../helpers/pinia';

function stubLocation(search: string, hash = '') {
  vi.stubGlobal('location', {
    search,
    hash,
    ancestorOrigins: [] as unknown as DOMStringList,
    href: `http://localhost/${search}${hash}`,
    origin: 'http://localhost',
    protocol: 'http:',
    host: 'localhost',
    hostname: 'localhost',
    port: '',
    pathname: '/',
    assign: vi.fn(),
    reload: vi.fn(),
    replace: vi.fn(),
  } as Location);
}

describe('useAgreementStore', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('bootstrapFromUrl active un accord enregistré (?accord=kuhn)', () => {
    stubLocation('?accord=kuhn');
    const pinia = createFreshPinia();
    const a = useAgreementStore(pinia);
    a.bootstrapFromUrl();
    expect(a.activeAccordId).toBe('kuhn');
    expect(a.accordActif).toBe(true);
  });

  it('bootstrapFromUrl respecte « Appliquer » décoché pour un accord déjà chargé', () => {
    stubLocation('?accord=kuhn');
    const pinia = createFreshPinia();
    const a = useAgreementStore(pinia);
    a.bootstrapFromUrl();
    a.accordActif = false;
    a.bootstrapFromUrl();
    expect(a.activeAccordId).toBe('kuhn');
    expect(a.accordActif).toBe(false);
  });

  it('bootstrapFromUrl lit accord dans la query du hash', () => {
    stubLocation('', '#/step?accord=kuhn');
    const pinia = createFreshPinia();
    const a = useAgreementStore(pinia);
    a.bootstrapFromUrl();
    expect(a.activeAccordId).toBe('kuhn');
  });

  it('bootstrapFromUrl ignore un id inconnu', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    stubLocation('?accord=inconnu-xyz');
    const pinia = createFreshPinia();
    const a = useAgreementStore(pinia);
    a.$patch({ activeAccordId: null, accordActif: false });
    a.bootstrapFromUrl();
    expect(a.activeAccordId).toBe(null);
    expect(a.accordActif).toBe(false);
    warn.mockRestore();
  });

  it('bootstrapFromUrl ne fait rien sans param accord', () => {
    stubLocation('');
    const pinia = createFreshPinia();
    const a = useAgreementStore(pinia);
    a.$patch({ activeAccordId: 'kuhn', accordActif: true });
    a.bootstrapFromUrl();
    expect(a.activeAccordId).toBe('kuhn');
    expect(a.accordActif).toBe(true);
  });
});

describe('taux préremplis par accord', () => {
  it('changement d’accord : les taux de l’accord précédent ne restent pas', async () => {
    const { defineAgreement } = await import('@/domain/agreements/agreement');
    const { registerAgreement } = await import('@/domain/agreements/registry');
    const { useSituationStore } = await import('@/stores/situation');
    registerAgreement(
      defineAgreement({
        id: 'test-sans-prime',
        nom: 'Test',
        nomCourt: 'Test',
        url: '',
        dateEffet: '2024-01-01',
      }),
    );
    const pinia = createFreshPinia();
    setActivePinia(pinia);
    const agreement = useAgreementStore();
    agreement.$patch({ activeAccordId: 'kuhn', accordActif: true });
    agreement.applyDefaults();
    expect(useSituationStore().nationalPrimeOverrides.primeEquipe).toBe(0.86);

    agreement.$patch({ activeAccordId: 'test-sans-prime' });
    agreement.applyDefaults();
    expect(useSituationStore().nationalPrimeOverrides.primeEquipe).toBeUndefined();
  });
});
