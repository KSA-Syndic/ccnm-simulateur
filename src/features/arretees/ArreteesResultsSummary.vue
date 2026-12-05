<script setup lang="ts">
import { computed } from 'vue';
import type { ArreteesSummaryVue } from '@/domain/arretees/aggregateFromPeriodes';
import { formatMensuelDuComposantes } from '@/domain/arretees/formatDuDetail';
import { formatMoney } from '@/domain/utils/format';
import { useArreteesStore } from '@/stores/arretees';
import { WIZARD_LABELS } from '@/domain/ui/labels';
import { buildArreteesLegalNotes } from '@/domain/legal/arreteesLegalNotes';

const props = withDefaults(
  defineProps<{
    summary: ArreteesSummaryVue;
    /** Désactive le bouton pendant la génération Word/PDF. */
    exportBusy?: boolean;
  }>(),
  { exportBusy: false },
);

const emit = defineEmits<{
  exportPdf: [];
}>();

const arretees = useArreteesStore();

const legalContent = computed(() =>
  buildArreteesLegalNotes({
    firstPeriodKey: props.summary.detailMois[0]?.periodKey,
    accordEcrit: arretees.accordEcrit,
    changementClassification: Boolean(arretees.dateChangementClassification),
    dateRupture: arretees.dateRuptureEffective,
  }),
);
</script>

<template>
  <div id="arretees-results" class="arretees-results">
    <div class="arretees-results-card">
      <h3 class="arretees-results-title">
        {{ WIZARD_LABELS.arreteesResultsTitle }}
      </h3>

      <div id="arretees-summary">
        <template v-if="summary.conformeAuSMH">
          <p class="arretees-en-ordre-msg">
            {{ WIZARD_LABELS.arreteesConformeMsg }}
          </p>
        </template>
        <template v-else>
          <details class="arretees-accordion-summary result-details-toggle" open>
            <summary class="arretees-accordion-summary-title">
              {{ WIZARD_LABELS.arreteesResumeAnneeTitle }}
            </summary>
            <div class="arretees-summary result-details">
              <div class="result-detail-item">
                <span class="result-detail-label">Période</span>
                <span class="result-detail-value"
                  >{{ summary.dateDebutLabel }} → {{ summary.dateFinLabel }}</span
                >
              </div>
              <div class="result-detail-item">
                <span class="result-detail-label">Années avec écart</span>
                <span class="result-detail-value"
                  >{{ summary.anneesAvecEcartCount }} sur {{ summary.nbAnnees }}</span
                >
              </div>
              <div class="result-detail-item total-row">
                <span class="result-detail-label">Total des arriérés</span>
                <span class="result-detail-value">{{ formatMoney(summary.totalArretees) }}</span>
              </div>
            </div>

            <div
              v-if="summary.detailsParAnnee.length > 0"
              class="arretees-details-table result-details"
            >
              <div class="arretees-detail-header">
                <span class="detail-col-periode">Année</span>
                <span class="detail-col-montants">Perçu → Dû</span>
                <span class="detail-col-diff">Écart</span>
              </div>
              <div
                v-for="a in summary.detailsParAnnee"
                :key="a.annee"
                :class="
                  a.ecart > 0
                    ? 'arretees-detail-row-elegant detail-row-arretees'
                    : 'arretees-detail-row-elegant detail-row-positif'
                "
              >
                <span class="detail-periode">{{ a.annee }} ({{ a.nbMoisSaisis }} mois)</span>
                <span class="detail-montants-inline"
                  >{{ formatMoney(a.totalReel) }} → {{ formatMoney(a.totalDu) }}</span
                >
                <span class="detail-diff-value">{{
                  a.ecart > 0 ? `- ${formatMoney(a.ecart)}` : formatMoney(0)
                }}</span>
              </div>
            </div>
          </details>

          <details
            v-if="summary.detailMois.length > 0"
            class="arretees-accordion-detail result-details-toggle"
          >
            <summary class="arretees-accordion-detail-title">
              {{ WIZARD_LABELS.arreteesDetailMoisTitle }}
            </summary>
            <div class="arretees-details-table result-details">
              <div class="arretees-detail-header">
                <span class="detail-col-periode">Période</span>
                <span class="detail-col-montants">Réel → Dû</span>
                <span class="detail-col-diff">Écart mensuel</span>
              </div>
              <div
                v-for="(d, idx) in summary.detailMois"
                :key="idx"
                :class="
                  d.difference > 0
                    ? 'arretees-detail-row-elegant detail-row-arretees'
                    : 'arretees-detail-row-elegant detail-row-positif'
                "
              >
                <span class="detail-periode">
                  {{ d.periode }}
                  <span v-if="formatMensuelDuComposantes(d)" class="arretees-du-composantes">
                    {{ formatMensuelDuComposantes(d) }}
                  </span>
                </span>
                <span class="detail-montants-inline"
                  >{{ formatMoney(d.salaireMensuelReel) }} →
                  {{ formatMoney(d.salaireMensuelDu) }}</span
                >
                <span class="detail-diff-value">{{
                  d.difference > 0
                    ? `- ${formatMoney(Math.abs(d.difference))}`
                    : d.difference < 0
                      ? `+ ${formatMoney(Math.abs(d.difference))}`
                      : formatMoney(0)
                }}</span>
              </div>
            </div>
          </details>
        </template>
      </div>

      <div v-if="legalContent.hasAny" id="arretees-legal-info" class="arretees-legal-info">
        <h4>{{ WIZARD_LABELS.arreteesLegalPointsTitle }}</h4>
        <ul
          v-if="legalContent.neg.length > 0"
          class="arretees-legal-list arretees-legal-list--warn"
        >
          <li v-for="(t, i) in legalContent.neg" :key="'n' + i">❌ {{ t }}</li>
        </ul>
        <ul v-if="legalContent.pos.length > 0" class="arretees-legal-list arretees-legal-list--ok">
          <li v-for="(t, i) in legalContent.pos" :key="'p' + i">✅ {{ t }}</li>
        </ul>
      </div>

      <div class="arretees-export-action">
        <button
          id="btn-generer-pdf-arretees"
          type="button"
          class="book-btn btn-primary"
          :disabled="props.exportBusy"
          @click="emit('exportPdf')"
        >
          {{ props.exportBusy ? 'Génération…' : WIZARD_LABELS.arreteesExportPdf }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Rapport Arriérés */

.arretees-results h3 {
  margin-top: 0;
  margin-bottom: 15px;
  font-size: 1.1rem;
  color: var(--charte-color-text);
}

/* Résultats arriérés : aligné sur la section résultat rémunération */
.arretees-results {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 2px solid var(--charte-color-neutral-200);
}

.arretees-results-card {
  /* carte de la charte 1.3 : angles droits, ombre pleine décalée */
  padding: 30px;
  border: var(--charte-border-width) solid var(--charte-color-card-border);
  border-radius: var(--charte-radius-card);
  background: var(--charte-color-card-background);
  box-shadow: var(--charte-shadow-card);
  margin: 0 var(--charte-card-offset) calc(20px + var(--charte-card-offset)) 0;
}

.arretees-results-title {
  margin: 0 0 20px 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--charte-color-text);
  text-align: center;
}

.arretees-en-ordre-msg {
  margin: 0;
  padding: 16px;
  font-size: 1.1rem;
  font-weight: 500;
  color: var(--charte-color-success-text);
  text-align: center;
  background: var(--charte-color-success-subtle);
  border-radius: var(--charte-radius-none);
}

.arretees-details-table {
  background: white;
  border: 1px solid var(--charte-color-neutral-200);
  border-radius: var(--charte-radius-none);
  overflow: hidden;
}

.arretees-accordion-summary-title,
.arretees-accordion-detail-title {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 6px 8px;
  min-width: 0;
}

.arretees-accordion-summary-title::-webkit-details-marker,
.arretees-accordion-detail-title::-webkit-details-marker {
  display: none;
}

.arretees-accordion-summary-title::before,
.arretees-accordion-detail-title::before {
  content: '▸';
  display: inline-block;
  margin-right: 0;
  flex-shrink: 0;
  margin-top: 0.15em;
  transition: transform 0.2s;
}

.arretees-accordion-summary[open] .arretees-accordion-summary-title::before,
.arretees-accordion-detail[open] .arretees-accordion-detail-title::before {
  transform: rotate(90deg);
}

.arretees-detail-header {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.6fr) minmax(0, 0.9fr);
  gap: 8px 10px;
  padding: 10px 0 12px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--charte-color-neutral-600);
  text-transform: uppercase;
  letter-spacing: 0.02em;
  border-bottom: 2px solid var(--charte-color-neutral-200);
  align-items: center;
}

.arretees-detail-header .detail-col-periode {
  text-align: left;
  min-width: 0;
  overflow-wrap: break-word;
}

.arretees-detail-header .detail-col-montants {
  text-align: center;
  min-width: 0;
  overflow-wrap: break-word;
}

.arretees-detail-header .detail-col-diff {
  text-align: right;
  min-width: 0;
  overflow-wrap: break-word;
}

.arretees-detail-row-elegant {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.6fr) minmax(0, 0.9fr);
  gap: 8px 10px;
  padding: 8px 0;
  font-size: 1rem;
  border-bottom: 1px solid var(--charte-color-neutral-200);
  align-items: center;
}

.arretees-detail-row-elegant:last-child {
  border-bottom: none;
}

.arretees-detail-row-elegant .detail-periode {
  font-weight: 500;
  color: var(--charte-color-text);
  text-align: left;
}

.arretees-detail-row-elegant .detail-montants-inline {
  color: var(--charte-color-neutral-600);
  text-align: center;
}

.arretees-detail-row-elegant .detail-diff-value {
  font-weight: 600;
  text-align: right;
}

/* Arriérés (sous-paiement) en rouge */
.detail-row-arretees .detail-diff-value {
  color: var(--charte-color-danger);
}

/* Mois positif (conforme ou surplus) en vert */
.detail-row-positif .detail-diff-value {
  color: var(--charte-color-success);
}

.detail-periode {
  font-weight: 600;
  color: var(--charte-color-text);
  text-transform: capitalize;
}

.detail-diff-value {
  font-weight: 700;
  color: var(--charte-color-primary);
  font-size: 1.05rem;
}

.arretees-legal-info {
  background: var(--charte-color-warning-subtle);
  border: 1px solid var(--charte-color-warning);
  border-radius: var(--charte-radius-none);
  padding: 15px;
  margin: 15px 0;
  font-size: 0.9rem;
}

.arretees-legal-info h4 {
  margin-top: 0;
  color: var(--charte-color-warning-text);
}

.arretees-legal-info ul {
  margin: 10px 0;
  padding-left: 20px;
}

.arretees-legal-list {
  margin: 0.5rem 0 0;
  padding-left: 1.25rem;
}
.arretees-legal-list--warn {
  color: var(--charte-color-danger-text);
}
.arretees-legal-list--ok {
  color: var(--charte-color-success-text);
}
.arretees-legal-info h4 {
  margin: 0.25rem 0;
  font-size: 1rem;
}
.arretees-du-composantes {
  display: block;
  font-size: 0.85em;
  font-weight: 400;
  color: var(--charte-color-neutral-600);
  margin-top: 0.15rem;
}
.arretees-export-action {
  display: flex;
  justify-content: center;
  margin-top: 1.25rem;
}
</style>
