<script setup lang="ts">
import { computed } from 'vue';
import { useAgreementStore } from '../../stores/agreement';
import { useSituationStore } from '../../stores/situation';
import { useUiStore } from '../../stores/ui';
import { useWizardNavigation } from '../../composables/useWizardNavigation';
import { storeToRefs } from 'pinia';
import { useRemunerationStore } from '@/stores/remuneration';
import { LEGAL_DISCLAIMER_RESULT, WIZARD_LABELS } from '../../domain/ui/labels';
import { buildResultHintBlocks } from '../../domain/hints/engine';
import {
  resolveWizardRemunerationElements,
  type WizardRemunerationResolved,
} from '../../domain/remuneration/compute';
import { useWizardStore } from '../../stores/wizard';
import ResultDetails from '../results/ResultDetails.vue';
import HintDisplay from '../results/HintDisplay.vue';
import EvolutionChart from '../inflation/EvolutionChart.vue';
import AccordOptionsPanel from '../agreement-options/AccordOptionsPanel.vue';

const disclaimerResult = LEGAL_DISCLAIMER_RESULT;

const wizard = useWizardStore();
const agreement = useAgreementStore();
const situation = useSituationStore();
const ui = useUiStore();
const { prevStep, goToStep } = useWizardNavigation();
const { input: wizardInput } = storeToRefs(useRemunerationStore());

function onRecommencer() {
  if (!window.confirm(WIZARD_LABELS.restartConfirmMessage)) {
    return;
  }
  ui.resetAll();
  goToStep(1);
}

/**
 * Calcul unique de l'étape (détail affiché et hints), refait seulement quand l'étape est
 * visible : les étapes restent montées, une frappe aux étapes 1 et 2 ne relance pas le moteur.
 */
let dernierCalcul: WizardRemunerationResolved | null = null;
const resolved = computed(() => {
  if (wizard.currentStep === 3 || !dernierCalcul) {
    dernierCalcul = resolveWizardRemunerationElements(wizardInput.value);
  }
  return dernierCalcul;
});

const hintBlocks = computed(() => {
  const r = resolved.value;
  return buildResultHintBlocks({
    scenario: r.scenario,
    groupe: r.active.groupe,
    classe: r.active.classe,
    anciennete: situation.anciennete,
    experiencePro: situation.experiencePro,
    accordActif: agreement.accordActif,
    agreement: r.accDoc,
    details: r.details,
  });
});
</script>

<template>
  <section class="wizard-step" aria-label="Étape 3 — Résultat">
    <div class="step-content">
      <h2>{{ WIZARD_LABELS.resultPageTitle }}</h2>
      <p class="step-subtitle">
        {{ WIZARD_LABELS.resultPageSubtitle }}
      </p>

      <AccordOptionsPanel />

      <ResultDetails :resolved="resolved" />

      <div id="hints-container" class="hints-container">
        <HintDisplay :blocks="hintBlocks" />
      </div>

      <p class="result-disclaimer" role="note">
        {{ disclaimerResult }}
      </p>

      <EvolutionChart />

      <div id="arretees-check-card" class="arretees-check-card">
        <p class="arretees-check-text">
          <strong id="result-arretees-prompt-title">{{
            WIZARD_LABELS.resultArreteesPromptTitle
          }}</strong>
        </p>
        <p id="result-arretees-prompt-body" class="arretees-check-text">
          {{ WIZARD_LABELS.resultArreteesPromptBody }}
        </p>
        <button
          id="btn-check-arretees"
          type="button"
          class="book-btn btn-primary"
          @click="goToStep(4, { allowForward: true })"
        >
          {{ WIZARD_LABELS.calculerArretees }}
        </button>
      </div>

      <div class="step-actions">
        <button type="button" class="book-btn btn-secondary" @click="prevStep">
          <span class="btn-icon btn-icon-left">‹</span> Modifier
        </button>
        <button type="button" class="book-btn btn-primary" @click="onRecommencer">
          <span class="btn-icon">↻</span> Recommencer
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.result-disclaimer {
  font-size: 0.85rem;
  line-height: 1.45;
  color: var(--charte-color-neutral-600);
  margin: 0 0 16px;
  padding: 12px 14px;
  background: var(--charte-color-neutral-100);
  border-left: 3px solid var(--charte-color-primary);
}

/* Carte de vérification arriérés (Étape 3) : carte pêche de la charte 1.3 (aplat CFDT, ombre décalée) */
.arretees-check-card {
  margin: 20px var(--charte-card-offset) calc(20px + var(--charte-card-offset)) 0;
  padding: 25px;
  background: var(--charte-color-card-peche-background);
  color: var(--charte-color-card-peche-text);
  border-radius: var(--charte-radius-card);
  box-shadow: var(--charte-shadow-card);
  text-align: center;
}

.arretees-check-text {
  margin: 0 0 10px 0;
  color: var(--charte-color-text);
  font-size: 0.95rem;
  line-height: 1.6;
}

.arretees-check-text:first-child {
  font-size: 1rem;
  margin-bottom: 8px;
}

.arretees-check-text:last-of-type {
  margin-bottom: 0;
}

.arretees-check-card button {
  margin-top: 15px;
}

/* Container de hints multiples */
.hints-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 15px 0;
}

.hints-container:empty {
  display: none;
}
</style>
