<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useWizardStore } from '../../stores/wizard';
import { useWizardNavigation } from '../../composables/useWizardNavigation';
import { CONFIG } from '../../domain/config';
import { calculateClassification, getClassesForGroupe } from '../../domain/classification/engine';
import {
  GROUPE_SELECT_LABELS,
  statutCadreClass,
  statutCadreLabel,
  WIZARD_LABELS,
} from '../../domain/ui/labels';
import { AppTooltip } from '../../components/ui';
import { buildWizardTooltipHtml } from '../../domain/ui/wizardTooltips';
import { scoresArrayFromWizardScores } from '../../domain/remuneration/compute';
import CriteriaRoulette from './CriteriaRoulette.vue';

const wizard = useWizardStore();
const { nextStep } = useWizardNavigation();

type SubStep = '1a' | '1b' | '1c';
const subStep = ref<SubStep>('1a');

const groupes = Object.keys(CONFIG.GROUPE_CLASSES) as string[];

const classesForGroupe = computed(() => (wizard.groupe ? getClassesForGroupe(wizard.groupe) : []));

watch(
  () => wizard.groupe,
  (newGroup, oldGroup) => {
    if (!newGroup || oldGroup === undefined || newGroup === oldGroup) return;
    const first = classesForGroupe.value[0];
    if (first != null) wizard.classe = first;
  },
);

const previewClassification = computed(() =>
  calculateClassification(scoresArrayFromWizardScores(wizard.scores)),
);

const statutEstimation = computed(() => statutCadreLabel(previewClassification.value.classe));

const statutDirect = computed(() => (wizard.classe ? statutCadreLabel(wizard.classe) : '—'));

function chooseManual() {
  wizard.mode = 'manual';
  subStep.value = '1b';
}

function chooseEstimation() {
  wizard.mode = 'estimation';
  CONFIG.CRITERES.forEach((c) => {
    if (wizard.scores[c.id] == null) wizard.scores[c.id] = 1;
  });
  subStep.value = '1c';
}

function validateManual() {
  if (wizard.groupe && wizard.classe) {
    nextStep();
  }
}

function groupeClasseTooltipHtml() {
  return buildWizardTooltipHtml('groupeClasse');
}

function validateEstimation() {
  const result = previewClassification.value;
  wizard.groupe = result.groupe;
  wizard.classe = result.classe;
  nextStep();
}
</script>

<template>
  <section class="wizard-step" aria-label="Étape 1 — Classification">
    <!-- 1a: Mode choice -->
    <div v-if="subStep === '1a'" class="step-content">
      <h2>{{ WIZARD_LABELS.step1aPageTitle }}</h2>
      <p class="step-subtitle">
        {{ WIZARD_LABELS.step1aPageSubtitle }}
      </p>
      <div class="choice-cards">
        <button type="button" class="choice-card" @click="chooseManual">
          <span class="choice-icon">✓</span>
          <span class="choice-title">{{ WIZARD_LABELS.connaisClasse }}</span>
          <span class="choice-desc">{{ WIZARD_LABELS.connaisClasseDesc }}</span>
        </button>
        <button type="button" class="choice-card" @click="chooseEstimation">
          <span class="choice-icon">?</span>
          <span class="choice-title">{{ WIZARD_LABELS.estimerClasse }}</span>
          <span class="choice-desc">{{ WIZARD_LABELS.estimerClasseDesc }}</span>
        </button>
      </div>
    </div>

    <!-- 1b: Direct selection -->
    <div v-else-if="subStep === '1b'" class="step-content">
      <h2>{{ WIZARD_LABELS.step1bPageTitle }}</h2>
      <p class="step-subtitle">
        {{ WIZARD_LABELS.step1bPageSubtitle }}
      </p>
      <div class="classification-direct">
        <div class="select-group-large">
          <label for="select-groupe"
            >Groupe
            <AppTooltip :content="groupeClasseTooltipHtml()" variant="result" position="top" />
          </label>
          <select id="select-groupe" v-model="wizard.groupe" class="book-select book-select-large">
            <option v-for="g in groupes" :key="g" :value="g">
              {{ GROUPE_SELECT_LABELS[g] ?? g }}
            </option>
          </select>
        </div>
        <div class="select-group-large">
          <label for="select-classe"
            >Classe
            <AppTooltip :content="groupeClasseTooltipHtml()" variant="result" position="top" />
          </label>
          <select
            id="select-classe"
            v-model.number="wizard.classe"
            class="book-select book-select-large"
          >
            <option v-for="c in classesForGroupe" :key="c" :value="c">
              {{ c }}
            </option>
          </select>
        </div>
      </div>
      <div class="classification-result-mini vertical">
        <div class="classification-badge large">
          <span class="groupe">{{ wizard.groupe }}</span>
          <span class="classe">{{ wizard.classe }}</span>
        </div>
        <span class="statut-badge" :class="statutCadreClass(wizard.classe)">{{
          statutDirect
        }}</span>
      </div>
      <div class="step-actions">
        <button type="button" class="book-btn btn-secondary" @click="subStep = '1a'">
          <span class="btn-icon btn-icon-left">‹</span> Retour
        </button>
        <button type="button" class="book-btn btn-primary" @click="validateManual">
          Suivant <span class="btn-icon btn-icon-right">›</span>
        </button>
      </div>
    </div>

    <!-- 1c: Estimation wizard -->
    <div v-else-if="subStep === '1c'" class="step-content">
      <h2>{{ WIZARD_LABELS.step1cPageTitle }}</h2>
      <p class="step-subtitle">
        {{ WIZARD_LABELS.step1cPageSubtitle }}
      </p>
      <div class="roulettes-container">
        <CriteriaRoulette
          v-for="(critere, index) in CONFIG.CRITERES"
          :key="critere.id"
          :critere="critere"
          :critere-index="index"
          :model-value="wizard.scores[critere.id] ?? 1"
          @update:model-value="(v) => (wizard.scores[critere.id] = v)"
        />
      </div>

      <div class="estimation-result vertical">
        <div class="score-mini">
          <span class="score-label">Score</span>
          <span class="score-value">{{ previewClassification.totalScore }}</span>
          <span class="score-max">/ 60</span>
        </div>
        <div class="classification-badge large">
          <span class="groupe">{{ previewClassification.groupe }}</span>
          <span class="classe">{{ previewClassification.classe }}</span>
        </div>
        <span class="statut-badge" :class="statutCadreClass(previewClassification.classe)">{{
          statutEstimation
        }}</span>
      </div>
      <div class="step-actions">
        <button type="button" class="book-btn btn-secondary" @click="subStep = '1a'">
          <span class="btn-icon btn-icon-left">‹</span> Retour
        </button>
        <button type="button" class="book-btn btn-primary" @click="validateEstimation">
          Valider <span class="btn-icon btn-icon-right">›</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Cartes de choix (Étape 1A) */
.choice-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 15px;
  margin-bottom: 20px;
}

.choice-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 25px 20px;
  background: var(--charte-color-background);
  border: 2px solid var(--charte-color-neutral-300);
  border-radius: var(--charte-radius-none);
  cursor: pointer;
  transition: var(--charte-motion-duration-fast) var(--charte-motion-easing-standard);
  text-align: center;
}

.choice-card:hover {
  border-color: var(--charte-color-primary);
  background: var(--charte-color-primary-tint);
}

.choice-icon {
  font-size: 2rem;
  margin-bottom: 10px;
}

.choice-title {
  font-weight: 600;
  font-size: 1rem;
  margin-bottom: 5px;
}

.choice-desc {
  font-size: 0.85rem;
  color: var(--charte-color-text-muted);
}

/* Classification directe (Étape 1B) */
.classification-direct {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 25px;
}

.select-group-large label {
  display: block;
  font-weight: 500;
  margin-bottom: 8px;
}

.classification-result-mini {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15px;
  padding: 20px;
  background: var(--charte-color-neutral-100);
  border-radius: var(--charte-radius-none);
  margin-bottom: 25px;
}

.classification-result-mini.vertical {
  flex-direction: column;
  gap: 10px;
}

/* Estimation (Étape 1C) */
.estimation-result {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15px;
  padding: 15px;
  background: var(--charte-color-neutral-100);
  border-radius: var(--charte-radius-none);
  margin: 20px 0;
  flex-wrap: wrap;
}

.estimation-result.vertical {
  flex-direction: column;
  gap: 10px;
}

.score-mini {
  display: flex;
  align-items: baseline;
  gap: 5px;
}

.score-mini .score-label {
  font-size: 0.85rem;
  color: var(--charte-color-text-muted);
}

.score-mini .score-value {
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--charte-color-primary);
}

.score-mini .score-max {
  font-size: 0.85rem;
  color: var(--charte-color-text-muted);
}

.roulettes-container {
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 25px;
}

/* Score Total */

.score-label {
  font-weight: 600;
  color: var(--charte-color-text-muted);
}

.score-value {
  font-size: 2rem;
  font-weight: 700;
  color: var(--charte-color-primary);
}

.score-max {
  font-size: 1.2rem;
  color: var(--charte-color-text-muted);
}

@media (max-width: 768px) {
  .choice-cards {
    grid-template-columns: 1fr;
  }
}
</style>
