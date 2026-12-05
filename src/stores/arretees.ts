import { defineStore } from 'pinia';
import {
  buildArreteesSummaryFromPeriodes,
  type ArreteesSummaryVue,
} from '@/domain/arretees/aggregateFromPeriodes';
import {
  appliquerSalairesVerses,
  buildFriseArretees,
  resolveDateRupture,
  type ArreteePeriode,
  type ChangementClassification,
} from '@/domain/arretees/timeline';
import { getGroupeForClasse } from '@/domain/classification/engine';
import { useRemunerationStore } from './remuneration';
import { useUiStore } from './ui';
import { useWizardStore } from './wizard';

/**
 * Dernière frise calculée par store (jusqu'à 120 mois de calcul) : réutilisée tant que ses
 * paramètres ne changent pas, ou que l'étape 4 est masquée.
 */
const friseEnCache = new WeakMap<object, { signature: string; frise: ArreteePeriode[] }>();

export const useArreteesStore = defineStore('arretees', {
  state: () => ({
    dateEmbauche: '',
    dateChangementClassification: '',
    /** Classe (1–18) occupée avant `dateChangementClassification` ; `null` : non renseignée. */
    classeAvantChangement: null as number | null,
    ruptureContrat: false,
    dateRupture: '',
    accordEcrit: false,
    surSMHSeul: true,
    /** Salaires versés saisis, par mois `YYYY-MM`. */
    salairesVerses: {} as Record<string, number>,
    currentPeriodIndex: -1,
    /** « Calculer les arriérés » demandé depuis la dernière saisie ou modification de la frise. */
    summaryRequested: false,
  }),
  getters: {
    /** Changement de classification applicable (date d'effet + classe antérieure), sinon `null`. */
    changementClassification(state): ChangementClassification | null {
      const classe = state.classeAvantChangement;
      const groupe = classe != null ? getGroupeForClasse(classe) : null;
      if (!state.dateChangementClassification || classe == null || !groupe) return null;
      return { date: state.dateChangementClassification, groupe, classe };
    },
    /** Date de rupture retenue : case cochée et date valide, postérieure à l'embauche. */
    dateRuptureEffective(state): string | null {
      return state.ruptureContrat
        ? resolveDateRupture(state.dateEmbauche, state.dateRupture)
        : null;
    },
    /** Mois de la frise et salaire dû ; recalculés seulement sur l'étape 4. */
    periodesDues(): ArreteePeriode[] {
      if (!this.dateEmbauche) return [];
      const cache = friseEnCache.get(this);
      if (cache && useWizardStore().currentStep !== 4) return cache.frise;
      const params = {
        wizardInput: useRemunerationStore().input,
        dateEmbauche: this.dateEmbauche,
        nbMois: useUiStore().nbMoisEffectif,
        smhSeul: this.surSMHSeul,
        changementClassification: this.changementClassification,
        dateRupture: this.dateRuptureEffective,
      };
      const signature = JSON.stringify(params);
      if (cache?.signature === signature) return cache.frise;
      const frise = buildFriseArretees(params);
      friseEnCache.set(this, { signature, frise });
      return frise;
    },
    periodes(): ArreteePeriode[] {
      return appliquerSalairesVerses(this.periodesDues, this.salairesVerses);
    },
    /** Synthèse affichée après « Calculer les arriérés ». */
    summary(): ArreteesSummaryVue | null {
      return this.summaryRequested ? buildArreteesSummaryFromPeriodes(this.periodes) : null;
    },
  },
  actions: {
    /** Plusieurs mois d'un coup (`YYYY-MM` → montant) ; `null` retire la saisie du mois. */
    setSalairesVerses(valeurs: Record<string, number | null>) {
      const next = { ...this.salairesVerses };
      for (const [mois, montant] of Object.entries(valeurs)) {
        if (montant == null) delete next[mois];
        else next[mois] = montant;
      }
      this.salairesVerses = next;
      this.summaryRequested = false;
    },
    setSalaireVerse(index: number, amount: number) {
      const key = this.periodes[index]?.periodKey;
      if (!key) return;
      this.salairesVerses = { ...this.salairesVerses, [key]: amount };
      this.summaryRequested = false;
    },
  },
  persist: {
    // Clé distincte de l'ancien format (frise et synthèse enregistrées telles quelles).
    key: 'arretees-v2',
    storage: sessionStorage,
  },
});
