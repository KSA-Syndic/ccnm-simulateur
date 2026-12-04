import { watch } from 'vue';
import { isCadre } from '@/domain/classification/engine';
import { hasBaremeDebutant } from '@/domain/remuneration/smh';
import { experienceProMinimale, normaliserTempsDeTravail } from '@/domain/situation/regles';
import { useSituationStore } from '@/stores/situation';
import { useWizardStore } from '@/stores/wizard';

/** Applique les règles de la situation à chaque changement de statut, de contrat ou d'ancienneté. */
export function useSituationRules() {
  const wizard = useWizardStore();
  const situation = useSituationStore();

  watch(
    [() => situation.forfait, () => isCadre(wizard.classe)],
    ([, cadre]) => situation.$patch(normaliserTempsDeTravail(situation, cadre)),
    { flush: 'sync', immediate: true },
  );

  /** Barème débutants (cadres F11/F12) : l'expérience suit l'ancienneté saisie. */
  watch(
    () => situation.anciennete,
    (anciennete) => {
      const min = experienceProMinimale(anciennete);
      const debutant = isCadre(wizard.classe) && hasBaremeDebutant(wizard.classe);
      if (debutant && situation.experiencePro < min) situation.experiencePro = min;
    },
  );
}
