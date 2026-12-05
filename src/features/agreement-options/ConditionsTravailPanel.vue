<script setup lang="ts">
import { computed } from 'vue';
import { useSituationStore } from '../../stores/situation';
import { useWizardStore } from '../../stores/wizard';
import { useAgreementStore } from '../../stores/agreement';
import { isCadre } from '../../domain/classification/engine';
import { CONFIG } from '../../domain/config';
import { getSemantiquesRemplaceesParAccord } from '@/domain/agreements/elementDefs';
import { SEMANTIC_ID } from '../../domain/types';
import { isNationalModalityActive } from '../../domain/convention/nationalModalityState';
import { AppTooltip, NumericInput } from '../../components/ui';
import { buildWizardTooltipHtml } from '../../domain/ui/wizardTooltips';
import { wizardToastTauxActivitePlage } from '../../domain/ui/wizardToasts';
import { dispatchAppToast } from '../../utils/appToast';
import HourlyPrimesList from './HourlyPrimesList.vue';
import AutresPrimesNationalesList from './AutresPrimesNationalesList.vue';

const situation = useSituationStore();
const wizard = useWizardStore();
const agreementStore = useAgreementStore();

const isCadreStatus = computed(() => isCadre(wizard.classe));
const showForfaitJours = computed(() => isCadreStatus.value && situation.forfait === 'jours');

const accordSubstitueEquipe = computed(() => {
  return getSemantiquesRemplaceesParAccord(agreementStore.activeAgreement).has(
    SEMANTIC_ID.PRIME_EQUIPE,
  );
});

const showEquipeCcnm = computed(() => !isCadreStatus.value && !accordSubstitueEquipe.value);

const travailEquipeActif = computed({
  get: () => isNationalModalityActive(situation.modalityState, 'travailEquipe'),
  set: (on: boolean) => {
    situation.modalityState = { ...situation.modalityState, travailEquipe: on };
  },
});

/** Infobulles statiques : construites une fois, pas à chaque rendu. */
const TOOLTIPS = {
  travailNuit: buildWizardTooltipHtml('travailNuit'),
  travailDimanche: buildWizardTooltipHtml('travailDimanche'),
  heuresSup: buildWizardTooltipHtml('heuresSup'),
  travailEquipe: buildWizardTooltipHtml('travailEquipe'),
  joursSupForfait: buildWizardTooltipHtml('joursSupForfait'),
};

function onTauxActiviteBlocked() {
  dispatchAppToast(
    wizardToastTauxActivitePlage(CONFIG.TAUX_ACTIVITE_MIN, CONFIG.TAUX_ACTIVITE_MAX),
    'info',
  );
}
</script>

<template>
  <details id="conditions-travail" class="conditions-details">
    <summary>Conditions de travail</summary>
    <div class="conditions-content">
      <!-- Part-time -->
      <div class="form-group">
        <label class="checkbox-label">
          <input v-model="situation.tempsPartiel" type="checkbox" class="book-checkbox" />
          <span>Temps partiel</span>
        </label>
        <div v-if="situation.tempsPartiel" class="sub-field sub-field-inline">
          <div class="input-with-unit">
            <NumericInput
              v-model="situation.tauxActivite"
              mode="decimal"
              :min="CONFIG.TAUX_ACTIVITE_MIN"
              :max="CONFIG.TAUX_ACTIVITE_MAX"
              aria-label="Taux d'activité"
              @blocked-by-min="onTauxActiviteBlocked"
              @blocked-by-max="onTauxActiviteBlocked"
            />
            <span class="input-unit">%</span>
          </div>
        </div>
      </div>

      <!-- Night work -->
      <div class="form-group">
        <label class="checkbox-label">
          <input v-model="situation.travailNuit" type="checkbox" class="book-checkbox" />
          <span>Travail de nuit</span>
          <AppTooltip :content="TOOLTIPS.travailNuit" variant="result" position="top" />
        </label>
        <div v-if="situation.travailNuit" class="sub-field sub-field-inline">
          <div class="input-with-unit">
            <NumericInput
              v-model="situation.heuresNuit"
              mode="decimal"
              :min="0"
              aria-label="Heures de nuit par mois"
            />
            <span class="input-unit">heures/mois</span>
          </div>
        </div>
      </div>

      <!-- Sunday -->
      <div class="form-group">
        <label class="checkbox-label">
          <input v-model="situation.travailDimanche" type="checkbox" class="book-checkbox" />
          <span>Travail le dimanche</span>
          <AppTooltip :content="TOOLTIPS.travailDimanche" variant="result" position="top" />
        </label>
        <div v-if="situation.travailDimanche" class="sub-field sub-field-inline">
          <div class="input-with-unit">
            <NumericInput
              v-model="situation.heuresDimanche"
              mode="decimal"
              :min="0"
              aria-label="Heures dimanche par mois"
            />
            <span class="input-unit">heures/mois</span>
          </div>
        </div>
      </div>

      <!-- Overtime (not forfait jours) -->
      <div v-if="!showForfaitJours" class="form-group">
        <label class="checkbox-label">
          <input v-model="situation.travailHeuresSup" type="checkbox" class="book-checkbox" />
          <span>Heures supplémentaires</span>
          <AppTooltip :content="TOOLTIPS.heuresSup" variant="result" position="top" />
        </label>
        <div v-if="situation.travailHeuresSup" class="sub-field sub-field-inline">
          <div class="input-with-unit">
            <NumericInput
              v-model="situation.heuresSup"
              mode="decimal"
              :min="0"
              aria-label="Heures supplémentaires par mois"
            />
            <span class="input-unit">heures/mois</span>
          </div>
        </div>
      </div>

      <!-- Team work (CCNM — non-cadre, hidden when enterprise agreement substitutes) -->
      <div v-if="showEquipeCcnm" class="form-group">
        <label class="checkbox-label">
          <input v-model="travailEquipeActif" type="checkbox" class="book-checkbox" />
          <span>Travail en équipe</span>
          <AppTooltip :content="TOOLTIPS.travailEquipe" variant="result" position="top" />
        </label>
      </div>

      <!-- Forfait jours sup -->
      <div v-if="showForfaitJours" class="form-group">
        <label class="checkbox-label">
          <input v-model="situation.travailJoursSupForfait" type="checkbox" class="book-checkbox" />
          <span>Jours supplémentaires (rachat)</span>
          <AppTooltip :content="TOOLTIPS.joursSupForfait" variant="result" position="top" />
        </label>
        <div v-if="situation.travailJoursSupForfait" class="sub-field sub-field-inline">
          <div class="input-with-unit">
            <NumericInput
              v-model="situation.joursSupForfait"
              mode="decimal"
              :min="0"
              aria-label="Jours supplémentaires rachetés par an"
            />
            <span class="input-unit">jours/an</span>
          </div>
        </div>
      </div>

      <HourlyPrimesList />

      <AutresPrimesNationalesList />
    </div>
  </details>
</template>

<style scoped>
/* Conditions de travail (collapsible) */
.conditions-details {
  margin-top: 20px;
  border: 1px solid var(--charte-color-neutral-200);
  border-radius: var(--charte-radius-none);
}

.conditions-details summary {
  padding: 12px 15px;
  cursor: pointer;
  font-weight: 500;
  background: var(--charte-color-neutral-100);
  border-radius: var(--charte-radius-none);
}

.conditions-details[open] summary {
  border-radius: var(--charte-radius-none) var(--charte-radius-none) 0 0;
  border-bottom: 1px solid var(--charte-color-neutral-200);
}

.conditions-content {
  padding: 15px;
  padding-bottom: 0;
}
</style>
