import { defineStore } from 'pinia';
import { readURLParams } from '@/infra/browser';
import { getAgreement, resolveActiveAgreement } from '../domain/agreements/registry';
import {
  getNbMoisImpose,
  getPrimes,
  resolvePrimeSemanticId,
  type PrimeDef,
} from '../domain/agreements/agreement';
import {
  getPrimesHoraires,
  seedAgreementPrimeUiDefaults,
  withDefaultActivePrimes,
} from '../domain/agreements/primeUiDefaults';
import { useSituationStore } from './situation';

export const useAgreementStore = defineStore('agreement', {
  state: () => ({
    activeAccordId: null as string | null,
    accordActif: false,
    inputs: {} as Record<string, unknown>,
    /** Accord dont les taux ont été préremplis dans `nationalPrimeOverrides`. */
    accordPrerempli: null as string | null,
  }),
  getters: {
    /** Accord chargé (URL / registre), même si la case « Appliquer » est décochée. */
    loadedAgreement: (state) => (state.activeAccordId ? getAgreement(state.activeAccordId) : null),
    /** Accord effectivement appliqué au calcul. */
    activeAgreement: (state) => resolveActiveAgreement(state),
    /** 12 ou 13 mois imposés par l'accord appliqué ; `null` sans accord. */
    nbMoisImpose(): 12 | 13 | null {
      return getNbMoisImpose(this.activeAgreement);
    },
  },
  actions: {
    /**
     * Lit `accord` dans l’URL (y compris query après le hash) et active l’accord si enregistré.
     * Accord déjà chargé (session restaurée) : la case « Appliquer » reste celle choisie par l’utilisateur.
     */
    bootstrapFromUrl(): void {
      const accord = readURLParams().accord;
      if (!accord) return;
      const loaded = getAgreement(accord);
      if (!loaded) {
        console.warn(`Accord "${accord}" non trouvé dans le registre`);
        return;
      }
      if (this.activeAccordId === loaded.id) return;
      this.activeAccordId = loaded.id;
      this.accordActif = true;
    },
    /** Heures et taux préremplis d'une prime horaire, sans écraser une saisie. */
    seedPrime(prime: PrimeDef): void {
      const situation = useSituationStore();
      const next = seedAgreementPrimeUiDefaults(prime, {
        agreementInputs: this.inputs,
        nationalPrimeOverrides: situation.nationalPrimeOverrides,
      });
      this.inputs = next.agreementInputs;
      situation.nationalPrimeOverrides = next.nationalPrimeOverrides;
    },
    /** À l'application d'un accord : primes cochées par défaut, heures et taux préremplis. */
    applyDefaults(): void {
      const doc = this.activeAgreement;
      if (!doc) return;
      if (this.accordPrerempli !== doc.id) {
        this.oublierTauxPreremplis();
        this.accordPrerempli = doc.id;
      }
      const inputs = withDefaultActivePrimes(doc, this.inputs);
      if (inputs) this.inputs = inputs;
      getPrimesHoraires(doc).forEach((p) => this.seedPrime(p));
    },
    /** Taux préremplis par un autre accord : retirés pour ne pas s'appliquer au nouvel accord. */
    oublierTauxPreremplis(): void {
      const ancien = this.accordPrerempli ? getAgreement(this.accordPrerempli) : null;
      if (!ancien) return;
      const situation = useSituationStore();
      const cles = new Set(getPrimes(ancien).map(resolvePrimeSemanticId));
      situation.nationalPrimeOverrides = Object.fromEntries(
        Object.entries(situation.nationalPrimeOverrides).filter(([k]) => !cles.has(k)),
      );
    },
  },
  persist: {
    storage: sessionStorage,
  },
});
