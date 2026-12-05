<script setup lang="ts">
import { ref, watch, onBeforeUnmount, nextTick, computed } from 'vue';
import {
  COULEURS_GRAPHIQUE,
  createChart,
  transparence,
  type ChartType,
} from '../../infra/adapters/chartjs';
import { storeToRefs } from 'pinia';
import { useRemunerationStore } from '@/stores/remuneration';
import {
  projectSalaryTotals,
  projectInflationTotals,
  averageInflationFromSeries,
  buildEvolutionSummaryHtml,
  getYearsToRetirement,
  INFLATION_FALLBACK_PCT,
} from '../../domain/evolution/projection';
import { loadInflationSeries } from '@/infra/inflation';
import { WIZARD_LABELS } from '../../domain/ui/labels';
import { formatFrDecimalFixed, formatMoney } from '../../domain/utils/format';
import { buildWizardTooltipHtml } from '../../domain/ui/wizardTooltips';
import { AppTooltip, NumericInput } from '../../components/ui';

const evolutionInflationTooltip = buildWizardTooltipHtml('evolutionInflation');

const { input: wizardInput } = storeToRefs(useRemunerationStore());

const detailsOpen = ref(false);
const augmentationPromptDismissed = ref(false);
type Horizon = '5' | '10' | '15' | '20' | '25' | '30' | 'retraite';
const projectionYears = ref<Horizon>('10');
const ageActuel = ref(30);
const augmentationAnnuelle = ref(0);
const inflationSeries = ref<Record<string, number>>({});
const inflationMeta = ref<{ source: string; period: string }>({ source: '', period: '' });
const summaryHtml = ref('');
const canvasRef = ref<HTMLCanvasElement | null>(null);
let chartInstance: ChartType | null = null;
let chartRenderTimer: ReturnType<typeof setTimeout> | undefined;

const showAugmentationPrompt = computed(
  () =>
    detailsOpen.value &&
    !augmentationPromptDismissed.value &&
    (Number(augmentationAnnuelle.value) || 0) === 0,
);

const inflationMetaCaption = computed(() => {
  const s = inflationMeta.value.source.trim();
  const p = inflationMeta.value.period.trim();
  if (!s && !p) return 'Inflation : chargement…';
  const periodText = p ? ` (${p})` : '';
  return `Inflation : ${s}${periodText}`;
});

function resolvedYears(): number {
  if (projectionYears.value === 'retraite') {
    return getYearsToRetirement(ageActuel.value);
  }
  return Number.parseInt(projectionYears.value, 10) || 10;
}

/** Rendus mis en file : deux mises à jour proches ne dessinent jamais en même temps sur le canevas. */
let renduEnCours: Promise<void> = Promise.resolve();
function renderChart(): Promise<void> {
  renduEnCours = renduEnCours.then(dessiner, dessiner);
  return renduEnCours;
}

async function dessiner() {
  const years = resolvedYears();
  const input = wizardInput.value;
  const aug = Number(augmentationAnnuelle.value) || 0;
  const avgInfl =
    Object.keys(inflationSeries.value).length > 0
      ? averageInflationFromSeries(inflationSeries.value)
      : INFLATION_FALLBACK_PCT;

  const salaryLine = projectSalaryTotals(input, years, aug);
  const initial = salaryLine[0]?.total ?? 0;
  const inflLine = projectInflationTotals(initial, years, avgInfl);

  const labels = salaryLine.map((p) => String(p.year));
  const salaryLabel = aug > 0 ? `Salaire (+${aug}%/an)` : 'Votre salaire';
  const inflationLabel = `Inflation cumulée (${formatFrDecimalFixed(avgInfl, 1)}%/an moy.)`;

  const finalSalary = salaryLine[salaryLine.length - 1]?.salary ?? 0;
  const finalInflation = inflLine[inflLine.length - 1]?.salary ?? 0;
  summaryHtml.value = buildEvolutionSummaryHtml({
    years,
    finalSalary,
    finalInflation: finalInflation || 1,
    avgInflationPct: avgInfl,
  });

  const pointRadius = years > 20 ? 2 : 4;
  const data = {
    labels,
    datasets: [
      {
        label: salaryLabel,
        data: salaryLine.map((p) => p.salary),
        borderColor: COULEURS_GRAPHIQUE.salaire,
        backgroundColor: transparence(COULEURS_GRAPHIQUE.salaire, 0.15),
        fill: true,
        tension: 0.3,
        borderWidth: 2,
        pointRadius,
        pointHoverRadius: 6,
      },
      {
        label: inflationLabel,
        data: inflLine.map((p) => p.salary),
        borderColor: COULEURS_GRAPHIQUE.inflation,
        backgroundColor: transparence(COULEURS_GRAPHIQUE.inflation, 0.1),
        fill: true,
        tension: 0.3,
        borderWidth: 2,
        pointRadius,
        pointHoverRadius: 6,
      },
    ],
  };

  await nextTick();
  if (!canvasRef.value) return;
  if (chartInstance) {
    chartInstance.data = data;
    chartInstance.update();
    return;
  }
  chartInstance = await createChart(canvasRef.value, {
    type: 'line',
    data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: true } },
      scales: {
        y: { ticks: { callback: (val) => formatMoney(Number(val)) } },
      },
    },
  });
}

function scheduleRenderChart() {
  if (!detailsOpen.value) return;
  if (chartRenderTimer) clearTimeout(chartRenderTimer);
  chartRenderTimer = setTimeout(() => {
    void renderChart();
  }, 200);
}

function dismissAugmentationPrompt() {
  augmentationPromptDismissed.value = true;
}

async function onDetailsToggle(ev: Event) {
  const el = ev.target as HTMLDetailsElement;
  detailsOpen.value = !!el.open;
  if (!el.open) return;
  augmentationPromptDismissed.value = false;
  // Affiche tout de suite avec la série de secours, puis met à jour avec la série en ligne.
  await renderChart();
  if (Object.keys(inflationSeries.value).length === 0) {
    const r = await loadInflationSeries();
    inflationSeries.value = r.values;
    inflationMeta.value = { source: r.source, period: r.period };
    if (detailsOpen.value) await renderChart();
  }
}

watch(projectionYears, () => {
  if (detailsOpen.value) void renderChart();
});

watch(augmentationAnnuelle, (v) => {
  if (Number(v) > 0) dismissAugmentationPrompt();
});

watch([ageActuel, augmentationAnnuelle, wizardInput], scheduleRenderChart, { deep: true });

onBeforeUnmount(() => {
  if (chartRenderTimer) clearTimeout(chartRenderTimer);
  chartInstance?.destroy();
});
</script>

<template>
  <!-- Aide hors du <summary> : un bouton ne peut pas être imbriqué dans un autre élément interactif. -->
  <div class="evolution-details-wrap">
    <details class="evolution-details" @toggle="onDetailsToggle">
      <summary id="evolution-details-summary" class="evolution-details-summary">
        <span class="evolution-details-summary-title">{{ WIZARD_LABELS.evolutionInflation }}</span>
      </summary>
      <div id="evolution-section" class="evolution-panel">
        <div class="evolution-controls">
          <label>
            Projection :
            <select id="projection-years" v-model="projectionYears" class="book-select-inline">
              <option value="5">5 ans</option>
              <option value="10">10 ans</option>
              <option value="15">15 ans</option>
              <option value="20">20 ans</option>
              <option value="25">25 ans</option>
              <option value="30">30 ans</option>
              <option value="retraite">Retraite</option>
            </select>
          </label>
          <label v-show="projectionYears === 'retraite'" id="age-input-wrapper">
            Âge :
            <NumericInput
              id="age-actuel"
              v-model="ageActuel"
              mode="integer"
              class="book-input-small"
              :min="18"
              :max="66"
              :max-length="2"
              aria-label="Âge actuel"
            />
          </label>
          <label
            class="evolution-augmentation-field"
            :class="{ 'evolution-augmentation-field--prompt': showAugmentationPrompt }"
          >
            <span
              v-if="showAugmentationPrompt"
              id="evolution-augmentation-prompt"
              class="evolution-augmentation-callout"
              role="status"
              aria-live="polite"
            >
              {{ WIZARD_LABELS.evolutionAugmentationPrompt }}
            </span>
            Augmentation/an :
            <NumericInput
              id="augmentation-annuelle"
              v-model="augmentationAnnuelle"
              mode="decimal"
              class="book-input-small"
              :min="0"
              :max="100"
              :step="0.1"
              :max-length="5"
              aria-label="Augmentation annuelle moyenne en pourcentage"
              :aria-describedby="
                showAugmentationPrompt ? 'evolution-augmentation-prompt' : undefined
              "
              @focus="dismissAugmentationPrompt"
            />
            %
          </label>
        </div>
        <div class="chart-container">
          <canvas
            ref="canvasRef"
            aria-label="Projection de la rémunération par rapport à l'inflation"
            role="img"
          />
        </div>
        <div id="evolution-summary" class="evolution-summary">
          <p class="evolution-summary-text" v-html="summaryHtml" />
          <small class="data-source">{{ inflationMetaCaption }}</small>
        </div>
      </div>
    </details>
    <span class="evolution-details-summary-tooltip">
      <AppTooltip
        :content="evolutionInflationTooltip"
        variant="compact"
        position="top"
        trigger-aria-label="Comprendre la projection par rapport à l'inflation"
      />
    </span>
  </div>
</template>

<style scoped>
/* Évolution (collapsible) */
.evolution-details {
  margin: 0;
  border: 1px solid var(--charte-color-neutral-200);
  border-radius: var(--charte-radius-none);
}

.evolution-details-wrap {
  position: relative;
  margin: 15px 0;
}

.evolution-details summary.evolution-details-summary {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 12px 44px 12px 15px;
  cursor: pointer;
  font-weight: 500;
}

.evolution-details-summary-title {
  flex: 1;
  min-width: 0;
}

.evolution-details-summary-tooltip {
  position: absolute;
  top: 12px;
  right: 15px;
  display: inline-flex;
}

.evolution-details .evolution-panel {
  padding: 15px;
}

.evolution-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 18px;
  margin-bottom: 12px;
  font-size: 0.85rem;
  color: var(--charte-color-neutral-600);
}

.evolution-controls label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  margin: 0;
}

.evolution-panel .evolution-controls .book-input-small {
  width: 4.25rem;
  min-width: 4.25rem;
  flex: 0 0 auto;
}

.evolution-panel .evolution-controls .book-select-inline {
  min-width: 5.5rem;
}

.evolution-augmentation-field {
  position: relative;
}

.evolution-augmentation-field--prompt {
  padding: 6px 10px;
  margin: -6px -10px;
  border: 2px solid var(--charte-color-primary);
  border-radius: var(--charte-radius-none);
  background: var(--charte-color-primary-tint);
  animation: evolution-augmentation-pulse 1.6s ease-in-out 3;
}

.evolution-augmentation-callout {
  position: absolute;
  bottom: calc(100% + 10px);
  left: 0;
  z-index: 20;
  max-width: min(18rem, 85vw);
  padding: 10px 12px;
  font-size: 0.8rem;
  font-weight: 500;
  line-height: 1.45;
  color: var(--charte-color-neutral-800);
  white-space: normal;
  background: #fff;
  border: 2px solid var(--charte-color-primary);
  border-radius: var(--charte-radius-none);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  animation: fadeIn 0.35s ease-out;
}

.evolution-augmentation-callout::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 1.25rem;
  border: 8px solid transparent;
  border-top-color: var(--charte-color-primary);
}

.evolution-panel {
  background: var(--charte-color-neutral-100);
  border: 1px solid var(--charte-color-neutral-300);
  border-radius: var(--charte-radius-none);
  padding: 15px;
  margin-top: 10px;
  animation: fadeIn 0.2s ease;
}

.book-select-inline {
  display: inline-block;
  width: auto;
  padding: 4px 8px;
  font-size: 0.85rem;
  border: 1px solid var(--charte-color-neutral-300);
  border-radius: var(--charte-radius-none);
  background: var(--charte-color-background);
}

.book-input-small {
  display: inline-block;
  width: 60px;
  padding: 4px 8px;
  font-size: 0.85rem;
  border: 1px solid var(--charte-color-neutral-300);
  border-radius: var(--charte-radius-none);
  text-align: center;
}

.chart-container {
  position: relative;
  height: 220px;
  width: 100%;
  background: var(--charte-color-background);
  border-radius: var(--charte-radius-none);
  padding: 10px;
}

.evolution-summary {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--charte-color-neutral-200);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.evolution-summary p,
.evolution-summary .evolution-summary-text {
  margin: 0;
  font-size: 0.85rem;
  color: var(--charte-color-text);
  line-height: 1.4;
}

.evolution-summary .data-source {
  color: var(--charte-color-text-muted);
  font-size: 0.75rem;
}

@media (max-width: 768px) {
  .evolution-panel {
    padding: 10px 8px;
  }

  .chart-container {
    height: 280px;
    margin: 12px -8px;
    width: calc(100% + 16px);
    padding: 6px 4px;
    border-radius: 0;
  }

  .evolution-summary {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .evolution-summary p {
    font-size: 0.9rem;
  }
}

@media (max-width: 480px) {
  .chart-container {
    height: 320px;
  }

  .book-select-inline {
    width: 100%;
    margin-top: 5px;
  }

  .book-input-small {
    width: 50px;
    padding: 3px 5px;
  }
}
</style>
