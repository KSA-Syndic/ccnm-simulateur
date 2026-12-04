import { defineStore } from 'pinia';
import { computed } from 'vue';
import type { WizardRemunerationInput } from '@/domain/remuneration/compute';
import { useAgreementStore } from './agreement';
import { useSituationStore } from './situation';
import { useWizardStore } from './wizard';

/** Entrée du moteur de rémunération, assemblée une fois pour tous les écrans et exports. */
export const useRemunerationStore = defineStore('remuneration', () => {
  const wizard = useWizardStore();
  const situation = useSituationStore();
  const agreement = useAgreementStore();

  const input = computed(
    (): WizardRemunerationInput => ({
      mode: wizard.mode,
      groupe: wizard.groupe,
      classe: wizard.classe,
      scores: wizard.scores,
      situation: {
        anciennete: situation.anciennete,
        territoireId: situation.territoireId,
        pointTerritorial: situation.pointTerritorial,
        tempsPartiel: situation.tempsPartiel,
        tauxActivite: situation.tauxActivite,
        forfait: situation.forfait,
        experiencePro: situation.experiencePro,
        travailNuit: situation.travailNuit,
        heuresNuit: situation.heuresNuit,
        travailDimanche: situation.travailDimanche,
        heuresDimanche: situation.heuresDimanche,
        travailHeuresSup: situation.travailHeuresSup,
        heuresSup: situation.heuresSup,
        travailJoursSupForfait: situation.travailJoursSupForfait,
        joursSupForfait: situation.joursSupForfait,
        nationalPrimeOverrides: situation.nationalPrimeOverrides,
        modalityState: situation.modalityState,
      },
      agreement: {
        accordActif: agreement.accordActif,
        activeAccordId: agreement.activeAccordId,
        inputs: agreement.inputs,
      },
    }),
  );

  return { input };
});
