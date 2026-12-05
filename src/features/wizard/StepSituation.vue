<script setup lang="ts">
import { useWizardStore } from '../../stores/wizard';
import { useSituationStore } from '../../stores/situation';
import { useWizardNavigation } from '../../composables/useWizardNavigation';
import { CONFIG, CONSTANTS } from '../../domain/config';
import { formatFrDecimalFixed, formatMoney } from '../../domain/utils/format';
import { isCadre } from '../../domain/classification/engine';
import { experienceProMinimale } from '../../domain/situation/regles';
import {
  getBaremeDebutantTranche,
  getSmhForClasse,
  hasBaremeDebutant,
  isBaremeDebutantApplicable,
} from '../../domain/remuneration/smh';
import { computed, ref, watch } from 'vue';
import { AppTooltip, NumericInput, SearchSelect } from '../../components/ui';
import type { SearchSelectOption } from '../../components/ui/SearchSelect.vue';
import {
  listTerritoiresPourSelection,
  TERRITOIRE_SAISIE_LIBRE,
} from '../../domain/remuneration/pointTerritorial';
import { buildWizardTooltipHtml } from '../../domain/ui/wizardTooltips';
import {
  statutCadreClass,
  statutCadreLabel,
  WIZARD_TOOLTIPS,
  WIZARD_TOASTS,
} from '../../domain/ui/labels';
import { wizardToastAncienneteMax } from '../../domain/ui/wizardToasts';
import { dispatchAppToast } from '../../utils/appToast';
import ConditionsTravailPanel from '../agreement-options/ConditionsTravailPanel.vue';

const wizard = useWizardStore();
const situation = useSituationStore();
const { prevStep, nextStep } = useWizardNavigation();

const isCadreValue = computed(() => isCadre(wizard.classe));

const classificationReady = computed(() => Boolean(wizard.groupe && wizard.classe >= 1));

const statutLabel = computed(() => {
  if (!classificationReady.value) return '—';
  return statutCadreLabel(wizard.classe);
});

/** Ancienneté en années entières positives : plancher de l'expérience professionnelle. */
const ancienneteEntiere = computed(() => experienceProMinimale(situation.anciennete));

const minExperiencePro = computed(() => (showCadreDebutant.value ? ancienneteEntiere.value : 0));

function onExperienceProBlur() {
  if (situation.experiencePro < ancienneteEntiere.value) {
    situation.experiencePro = ancienneteEntiere.value;
  }
}

const showCadreDebutant = computed(() => isCadreValue.value && hasBaremeDebutant(wizard.classe));

/**
 * Barème débutants F11/F12 : CCNM Annexe I (grille débutants) — champ affiché uniquement pour cadres en F11/F12.
 * L’ancienneté professionnelle hors entreprise sert au plafond du barème (seuil catalogue `BAREME_DEBUTANTS_SEUIL_EXP_PRO`).
 */
const smhDebutantPreview = computed(() => {
  if (!showCadreDebutant.value) return null;
  if (!isBaremeDebutantApplicable(wizard.classe, situation.experiencePro)) return null;
  const exp = Number(situation.experiencePro) || 0;
  const tranche = getBaremeDebutantTranche(exp);
  const montant = getSmhForClasse(wizard.classe, CONFIG.CURRENT_DATA_YEAR, exp);
  return { tranche, montant };
});

/** Afficher l’aperçu SMH seulement après une saisie manuelle (pas au chargement ni si sync ancienneté). */
const experienceProEditedByUser = ref(false);

const showSmhDebutantIndicatif = computed(
  () => smhDebutantPreview.value != null && experienceProEditedByUser.value,
);

watch(showCadreDebutant, (show) => {
  if (!show) experienceProEditedByUser.value = false;
});

function onExperienceProUserInput(v: number) {
  experienceProEditedByUser.value = true;
  situation.experiencePro = v;
}

const pointTerritorialTooltip = computed(() => buildWizardTooltipHtml('pointTerritorial'));

const territoires = listTerritoiresPourSelection(new Date());
const formatPoint = (v: number) => `${formatFrDecimalFixed(v)} €`;
const territoireOptions: SearchSelectOption[] = [
  ...territoires.map((t) => ({
    value: t.id,
    label: t.nom,
    detail: t.departements,
    meta: formatPoint(t.valeur),
    keywords: t.codes.join(' '),
  })),
  {
    value: TERRITOIRE_SAISIE_LIBRE,
    label: 'Autre territoire',
    detail: 'Saisir la valeur du point',
  },
];
const saisieLibrePoint = computed(() => situation.territoireId === TERRITOIRE_SAISIE_LIBRE);

const experienceProTooltip = computed(() => {
  const t = WIZARD_TOOLTIPS.experiencePro;
  const seuil = CONFIG.BAREME_DEBUTANTS_SEUIL_EXP_PRO;
  const base = String(t.description || '').trim();
  const desc = `${base} Si moins de ${String(seuil)} ans d'expérience professionnelle totale, le barème débutants F11/F12 peut s'appliquer.`;
  return buildWizardTooltipHtml('experiencePro', { description: desc });
});

const ancienneteTooltip = computed(() => buildWizardTooltipHtml('anciennete'));

function onExperienceProBlockedByMin() {
  if (!showCadreDebutant.value) return;
  dispatchAppToast(WIZARD_TOASTS.experienceProMinAnciennete, 'info');
}

function onAncienneteBlockedByMax() {
  dispatchAppToast(wizardToastAncienneteMax(CONSTANTS.ANCIENNETE_MAX), 'info');
}
</script>

<template>
  <section class="wizard-step" aria-label="Étape 2 — Situation">
    <div class="step-content">
      <h2>Votre situation</h2>

      <div class="recap-classification">
        <div class="recap-badge-wrapper">
          <div class="classification-badge small">
            <span class="groupe">{{ wizard.groupe }}</span>
            <span class="classe">{{ wizard.classe }}</span>
          </div>
          <span
            class="statut-badge small"
            :class="classificationReady ? statutCadreClass(wizard.classe) : ''"
            >{{ statutLabel }}</span
          >
        </div>
        <button type="button" class="btn-link" @click="prevStep">Modifier la classification</button>
      </div>

      <div class="form-grid">
        <div class="form-group">
          <label for="anciennete">
            Ancienneté (années)
            <AppTooltip :content="ancienneteTooltip" variant="result" position="top" />
          </label>
          <NumericInput
            id="anciennete"
            v-model="situation.anciennete"
            mode="integer"
            :min="0"
            :max="CONSTANTS.ANCIENNETE_MAX"
            @blocked-by-max="onAncienneteBlockedByMax"
          />
        </div>
      </div>

      <div v-if="!isCadreValue" id="modalites-non-cadre" class="modalites-non-cadre">
        <div class="form-group">
          <label for="territoire-point">
            Point territorial (zone)
            <AppTooltip :content="pointTerritorialTooltip" variant="result" position="top" />
          </label>
          <SearchSelect
            id="territoire-point"
            v-model="situation.territoireId"
            :options="territoireOptions"
            placeholder="Rechercher un département ou un numéro…"
          />
        </div>
        <div v-if="saisieLibrePoint" class="form-group">
          <label for="point-territorial">Valeur du point territorial (€)</label>
          <NumericInput
            id="point-territorial"
            v-model="situation.pointTerritorial"
            mode="decimal"
            :min="0"
            step="0.01"
          />
        </div>
      </div>

      <div v-if="isCadreValue" id="modalites-cadre" class="modalites-cadre">
        <div class="form-group">
          <label for="forfait">Type de forfait</label>
          <select id="forfait" v-model="situation.forfait" class="book-select">
            <option value="35h">Base 35h</option>
            <option value="heures">Forfait heures</option>
            <option value="jours">Forfait jours</option>
          </select>
        </div>

        <div v-if="showCadreDebutant" id="cadre-debutant" class="cadre-debutant">
          <div class="form-group">
            <label for="experience-pro">
              Expérience professionnelle (années)
              <AppTooltip :content="experienceProTooltip" variant="result" position="top" />
            </label>
            <NumericInput
              id="experience-pro"
              :model-value="situation.experiencePro"
              mode="integer"
              :min="minExperiencePro"
              @update:model-value="onExperienceProUserInput"
              @blur="onExperienceProBlur"
              @blocked-by-min="onExperienceProBlockedByMin"
            />
          </div>
          <p v-if="showSmhDebutantIndicatif && smhDebutantPreview" class="cadre-debutant-smh">
            <strong>Salaire minimum indicatif</strong> (barème débutants, tranche
            {{ smhDebutantPreview.tranche }}) :
            {{ formatMoney(smhDebutantPreview.montant) }}
            /an ({{ CONFIG.CURRENT_DATA_YEAR }})
          </p>
        </div>
      </div>

      <ConditionsTravailPanel />

      <div class="step-actions">
        <button type="button" class="book-btn btn-secondary" @click="prevStep">
          <span class="btn-icon btn-icon-left">‹</span> Retour
        </button>
        <button type="button" class="book-btn btn-primary" @click="nextStep">
          Calculer <span class="btn-icon btn-icon-right">›</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Récap classification (Étape 2) */
.recap-classification {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 15px;
  background: var(--charte-color-neutral-100);
  border-radius: var(--charte-radius-none);
  margin-bottom: 20px;
  font-size: 0.9rem;
}

.recap-badge-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}

.btn-link {
  background: none;
  border: none;
  color: var(--charte-color-link);
  cursor: pointer;
  font-size: 0.85rem;
  padding: 0;
  margin-left: auto;
}

.btn-link:hover {
  color: var(--charte-color-link-hover);
  text-decoration: underline;
}

.recap-classification {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
  margin-bottom: 1.25rem;
}
.recap-badge-wrapper {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.modalites-cadre {
  margin: 1rem 0;
}
.modalites-non-cadre {
  margin: 0 0 1rem;
}
.cadre-debutant-smh {
  margin: 0.75rem 0 0;
  font-size: 0.92rem;
  color: var(--charte-color-text-muted);
}
.cadre-debutant {
  margin-top: 0.75rem;
  padding: 0.75rem 1rem;
  border-radius: var(--charte-radius-none);
  border: 1px solid var(--charte-color-border);
  background: var(--charte-color-neutral-50);
}
</style>
