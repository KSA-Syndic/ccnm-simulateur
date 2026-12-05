<script setup lang="ts">
import { computed } from 'vue';
import { type AggregatedRemuneration } from '../../domain/remuneration/aggregate';
import { formatFrDecimalFixed, formatMoney, formatTauxActivite } from '../../domain/utils/format';
import { roundHourlyRate } from '../../domain/utils/rounding';
import { AppTooltip } from '../../components/ui';
import { useUiStore } from '../../stores/ui';
import { useSituationStore } from '../../stores/situation';
import { useAgreementStore } from '../../stores/agreement';
import { useWizardStore } from '../../stores/wizard';
import { CONFIG } from '../../domain/config';
import {
  getSmhHourlyBaseRate,
  getSmhDailyBaseRate,
  resolveActivityRate,
} from '../../domain/remuneration/rates';
import {
  WIZARD_LABELS,
  WIZARD_TOOLTIPS,
  RESULT_SALAIRE_BASE_TOOLTIP,
  statutCadreClass,
  statutCadreLabel,
} from '../../domain/ui/labels';
import AccordBadge from '../agreement-options/AccordBadge.vue';
import { buildLegalTooltipContent, getAccordNomCourt } from '../../domain/tooltip/builders';
import { wizardToastNbMoisImposeParAccord } from '../../domain/ui/wizardToasts';
import { dispatchAppToast } from '../../utils/appToast';

const props = defineProps<{
  data: AggregatedRemuneration;
}>();

const ui = useUiStore();
const situation = useSituationStore();
const agreement = useAgreementStore();
const wizard = useWizardStore();

const classificationReady = computed(() => Boolean(wizard.groupe && wizard.classe >= 1));
const statutBadgeLabel = computed(() =>
  classificationReady.value ? statutCadreLabel(wizard.classe) : '—',
);
const statutBadgeClass = computed(() =>
  classificationReady.value ? statutCadreClass(wizard.classe) : '',
);

const nbMoisImpose = computed(() => agreement.nbMoisImpose);

/** Document accord pour pastille sur les lignes « source accord » (étape résultat). */
const resultAccordDoc = computed(() => agreement.activeAgreement);

const resultContextNotice = computed(() => {
  let baseInfo = '';
  if (situation.forfait === 'jours') {
    baseInfo = `Forfait jours · ${CONFIG.FORFAIT_JOURS_REFERENCE} j/an`;
  } else if (situation.forfait === 'heures') {
    baseInfo = 'Forfait heures';
  } else {
    baseInfo = 'Base 35h/sem.';
  }
  if (situation.tempsPartiel) {
    const taux = Number(situation.tauxActivite) || CONFIG.TAUX_ACTIVITE_DEFAUT;
    baseInfo += ` · Temps partiel ${formatTauxActivite(taux)}%`;
  }
  const smhBaseAnnuel = Number(props.data.baseSMH) || 0;
  const activityRate = resolveActivityRate(situation.tempsPartiel, situation.tauxActivite);
  const isForfaitJours = situation.forfait === 'jours';
  const tauxSmhHoraire = getSmhHourlyBaseRate(smhBaseAnnuel, {
    nbMois: 12,
    activityRate,
    heuresMensuellesBase: CONFIG.DUREE_LEGALE_HEURES_MOIS,
  });
  const tauxJournalier = getSmhDailyBaseRate(smhBaseAnnuel, { activityRate });
  const tauxStr = isForfaitJours
    ? `${formatFrDecimalFixed(roundHourlyRate(tauxJournalier))} €/j`
    : `${formatFrDecimalFixed(roundHourlyRate(tauxSmhHoraire))} €/h`;
  const tauxLabel = isForfaitJours ? 'Taux journalier' : 'Taux horaire de référence (SMH)';
  return `${baseInfo} · ${tauxLabel} ${tauxStr}`;
});

function simplifyLabel(raw: string): string {
  return String(raw || '')
    .replace(/\bconventionnelle?\b/gi, '')
    .replace(/\bCCN(M)?\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+\)/g, ')')
    .trim();
}

const salaireBaseTooltipHtml = computed(() => {
  const t = RESULT_SALAIRE_BASE_TOOLTIP;
  return buildLegalTooltipContent(CONFIG.TOOLTIP_TEXTS, t.title, t.description, {
    sourceArticle: t.sourceArticle,
  });
});

const resultatMensuelTooltipHtml = computed(() => {
  const t = WIZARD_TOOLTIPS.resultatMensuel;
  return buildLegalTooltipContent(CONFIG.TOOLTIP_TEXTS, t.title, t.description, {
    sourceArticle: t.sourceArticle,
  });
});

const detailLineCount = computed(
  () =>
    1 +
    props.data.includedInSmhItems.length +
    props.data.sections.reduce((n, s) => n + s.items.length, 0),
);

function detailValueParts(amount: number): { text: string; positive: boolean } {
  if (amount > 0) return { text: `+${formatMoney(amount)}`, positive: true };
  return { text: formatMoney(amount), positive: false };
}

function hasDetailTooltip(tooltip: string | undefined): boolean {
  return Boolean(String(tooltip ?? '').trim());
}

const monthsToggleAriaLabel = computed(() =>
  nbMoisImpose.value != null
    ? "Répartition imposée par l'accord d'entreprise (cliquez pour plus d'informations)"
    : 'Choisir 12 ou 13 mois',
);

function selectNbMois(target: 12 | 13) {
  const imp = nbMoisImpose.value;
  if (imp != null && target !== imp) {
    const nom = getAccordNomCourt(agreement.activeAgreement) || "d'entreprise";
    dispatchAppToast(wizardToastNbMoisImposeParAccord(imp, nom), 'info');
    return;
  }
  ui.nbMois = target;
}
</script>

<template>
  <div class="remuneration-result" aria-live="polite">
    <div class="result-card">
      <div class="result-card-header-statut">
        <span id="result-statut-badge" class="statut-badge small" :class="statutBadgeClass">{{
          statutBadgeLabel
        }}</span>
      </div>
      <div class="result-main">
        <span id="result-smh" class="result-value">{{ formatMoney(data.totalAnnual) }}</span>
        <span id="result-label-annuel" class="result-label">{{
          WIZARD_LABELS.resultatAnnuel
        }}</span>
      </div>

      <div class="result-monthly">
        <span id="result-mensuel" class="result-value-secondary">{{
          formatMoney(data.totalMonthly)
        }}</span>
        <div id="result-label-mensuel" class="result-label">
          <span>{{ WIZARD_LABELS.resultatMensuel }}</span>
          <AppTooltip
            :content="resultatMensuelTooltipHtml"
            variant="result"
            position="top"
            trigger-aria-label="Montant mensuel indicatif (moyenne sur 12 ou 13 mois)"
          />
        </div>
        <div
          class="months-toggle"
          :class="{ 'months-toggle-locked': nbMoisImpose != null }"
          role="group"
          :aria-label="monthsToggleAriaLabel"
        >
          <button
            type="button"
            class="month-btn"
            :class="{ active: ui.nbMoisEffectif === 12 }"
            :aria-pressed="ui.nbMoisEffectif === 12"
            data-months="12"
            @click="selectNbMois(12)"
          >
            12 mois
          </button>
          <button
            type="button"
            class="month-btn"
            :class="{ active: ui.nbMoisEffectif === 13 }"
            :aria-pressed="ui.nbMoisEffectif === 13"
            data-months="13"
            @click="selectNbMois(13)"
          >
            13 mois
          </button>
        </div>
      </div>

      <span id="result-context-notice" class="result-card-caption">{{ resultContextNotice }}</span>
      <span id="result-hourly-deduced" class="result-card-caption result-card-caption-compact" />
    </div>

    <details class="result-details-toggle" open>
      <summary id="result-details-summary">
        {{ WIZARD_LABELS.detailCalcul }}
      </summary>
      <div id="result-details" class="result-details">
        <div class="result-detail-item">
          <span class="result-detail-label">
            <span class="result-detail-label-text">Salaire de base</span>
            <AppTooltip
              :content="salaireBaseTooltipHtml"
              variant="result"
              position="top"
              trigger-aria-label="Détail salaire de base (minimum conventionnel)"
            />
          </span>
          <span class="result-detail-value">{{ formatMoney(data.baseSMH) }}</span>
        </div>

        <div
          v-for="item in data.includedInSmhItems"
          :key="'in-smh-' + item.semanticId"
          class="result-detail-item smh-sub-line"
        >
          <span class="result-detail-label">
            <span class="result-detail-label-text">↳ dont {{ simplifyLabel(item.label) }}</span>
            <AccordBadge
              v-if="item.source === 'accord' && resultAccordDoc"
              :agreement="resultAccordDoc"
            />
            <AppTooltip
              v-if="hasDetailTooltip(item.tooltip)"
              :content="String(item.tooltip)"
              variant="result"
              position="top"
              :trigger-aria-label="`Détail : ${simplifyLabel(item.label)}`"
            />
            <span v-else class="result-detail-tooltip-spacer" aria-hidden="true" />
          </span>
          <span class="result-detail-value">{{ formatMoney(item.amount) }}</span>
        </div>

        <template v-for="section in data.sections" :key="section.label">
          <div
            v-for="item in section.items"
            :key="item.semanticId + section.label"
            class="result-detail-item"
          >
            <span class="result-detail-label">
              <span class="result-detail-label-text">{{ simplifyLabel(item.label) }}</span>
              <AccordBadge
                v-if="item.source === 'accord' && resultAccordDoc"
                :agreement="resultAccordDoc"
              />
              <AppTooltip
                v-if="hasDetailTooltip(item.tooltip)"
                :content="String(item.tooltip)"
                variant="result"
                position="top"
                :trigger-aria-label="`Détail : ${simplifyLabel(item.label)}`"
              />
              <span v-else class="result-detail-tooltip-spacer" aria-hidden="true" />
            </span>
            <span
              class="result-detail-value"
              :class="{ positive: detailValueParts(item.amount).positive }"
              >{{ detailValueParts(item.amount).text }}</span
            >
          </div>
        </template>

        <div v-if="detailLineCount > 1" class="result-detail-item total-row">
          <span class="result-detail-label"><strong>Total annuel brut</strong></span>
          <span class="result-detail-value"
            ><strong>{{ formatMoney(data.totalAnnual) }}</strong></span
          >
        </div>
      </div>
    </details>
  </div>
</template>

<style scoped>
.result-card-caption {
  display: block;
  margin-top: 10px;
  color: var(--charte-color-text-muted);
  font-size: 0.78rem;
  letter-spacing: 0.02em;
}

.result-card-caption-compact {
  margin-top: 4px;
  font-size: 0.72rem;
}

/* Résultat simplifié */
.result-card {
  text-align: center;
  padding: 30px 20px;
  margin: 20px var(--charte-card-offset) calc(20px + var(--charte-card-offset)) 0;
}

.result-main .result-value {
  display: block;
  font-size: 2.5rem;
  font-weight: 700;
}

.result-main .result-label {
  font-size: 0.9rem;
  opacity: 0.9;
}

.result-monthly {
  margin-top: 15px;
  padding-top: 15px;
  border-top: 1px solid rgba(255, 255, 255, 0.2);
}

.result-monthly .result-value-secondary {
  font-size: 1.5rem;
  font-weight: 600;
}

.result-monthly .result-label {
  display: flex;
  justify-content: center;
  gap: 0.35rem;
  font-size: 0.85rem;
  opacity: 0.8;
}

/* Toggle 12/13 mois */
.months-toggle {
  display: inline-flex;
  margin-top: 10px;
  background: rgba(0, 0, 0, 0.1);
  padding: 3px;
}

.month-btn {
  padding: 5px 14px;
  font-size: 0.75rem;
  font-weight: 500;
  border: none;
  background: transparent;
  color: rgba(0, 0, 0, 0.5);
  cursor: pointer;
  transition: all 0.2s ease;
}

.month-btn:disabled {
  cursor: not-allowed;
  opacity: 0.85;
}

.result-card {
  /* carte de la charte 1.3 : angles droits, ombre pleine décalée */
  padding: 30px;
  border: var(--charte-border-width) solid var(--charte-color-card-border);
  border-radius: var(--charte-radius-card);
  background: var(--charte-color-card-background);
  box-shadow: var(--charte-shadow-card);
  text-align: center;
}

.result-main {
  margin-bottom: 20px;
}

.result-label {
  display: block;
  font-size: 0.9rem;
  color: var(--charte-color-text-muted);
  margin-bottom: 5px;
}

.result-value {
  display: block;
  font-size: 2.5rem;
  font-weight: 700;
  color: var(--charte-color-success);
}

.result-detail-label-text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.result-monthly {
  padding-top: 15px;
  border-top: 2px dashed var(--charte-color-neutral-300);
}

.result-value-secondary {
  display: block;
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--charte-color-primary);
}

@media (max-width: 768px) {
  .result-value {
    font-size: 2rem;
  }
}

.result-card-header-statut {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 0.35rem;
}
</style>
