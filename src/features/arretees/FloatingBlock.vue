<script setup lang="ts">
import { estPetitEcran, PETIT_ECRAN } from '@/utils/media';
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue';
import { useWizardStore } from '@/stores/wizard';
import { useArreteesStore } from '../../stores/arretees';
import { AppTooltip, NumericInput } from '../../components/ui';
import { formatMensuelDuAvecDetail } from '../../domain/arretees/formatDuDetail';
import { isPeriodeSaisie } from '../../domain/arretees/timeline';
import { clampNumber } from '../../domain/input/numericSanitize';
import { toFiniteNumber } from '../../domain/utils/rounding';
import { WIZARD_LABELS } from '../../domain/ui/labels';

const props = defineProps<{
  resolvePointCoords?: (index: number) => { x: number; y: number } | null;
}>();

const emit = defineEmits<{
  opened: [];
  dismissed: [];
}>();

const arreteesStore = useArreteesStore();
const wizardStore = useWizardStore();
const salaryAmount = ref(0);
const visible = ref(false);
const dismissedByUser = ref(false);
const salaryInputRef = ref<InstanceType<typeof NumericInput> | null>(null);
const panelRef = ref<HTMLElement | null>(null);
/** Position réelle du point sur le graphique (date en abscisse). */
const pointCoords = ref<{ x: number; y: number } | null>(null);
/** Ancrage du panneau (peut être décalé en X aux bords du graphique). */
const panelCoords = ref<{ x: number; y: number } | null>(null);
const layerReady = ref(false);
const layerAnimating = ref(false);
const popIn = ref(false);
const mobilePanelFixed = ref(false);
/** Cordon vertical (repère wrapper), aligné en X sur le point du graphique. */
const cordonLayout = ref<{ left: number; top: number; visible: boolean }>({
  left: 0,
  top: 0,
  visible: false,
});

let resizeObserver: ResizeObserver | undefined;
let mobileMq: MediaQueryList | undefined;

const currentPeriod = computed(() => {
  if (arreteesStore.currentPeriodIndex < 0) return null;
  return arreteesStore.periodes[arreteesStore.currentPeriodIndex] ?? null;
});

const markerStyle = computed(() => {
  if (!pointCoords.value) return { visibility: 'hidden' as const };
  return {
    left: `${pointCoords.value.x}px`,
    top: `${pointCoords.value.y}px`,
  };
});

const panelStyle = computed(() => {
  if (!panelCoords.value) return { visibility: 'hidden' as const };
  if (mobilePanelFixed.value) {
    return {
      left: `${panelCoords.value.x}px`,
      top: '8px',
      transform: 'translateX(-50%)',
    };
  }
  return {
    left: `${panelCoords.value.x}px`,
    top: `${panelCoords.value.y}px`,
    transform: 'translate(-50%, calc(-100% - 36px))',
  };
});

const cordonStyle = computed(() => {
  if (!cordonLayout.value.visible) return { display: 'none' };
  return {
    left: `${cordonLayout.value.left}px`,
    top: `${cordonLayout.value.top}px`,
    display: 'block',
  };
});

const isMobilePanel = estPetitEcran;

function getChartWrapper(): HTMLElement | null {
  return document.querySelector('.curve-chart-wrapper');
}

/** Repère de position du calque flottant (même base que `getChartPointCoordsInWrapper`). */
function getPositionHost(): HTMLElement | null {
  return document.querySelector('.curve-host');
}

function clampPanelX(x: number, wrapper: HTMLElement): number {
  const half = clampNumber(wrapper.clientWidth * 0.42, 120, 158);
  return Math.max(half, Math.min(wrapper.clientWidth - half, x));
}

function computePanelCoords(
  raw: { x: number; y: number },
  wrapper: HTMLElement,
): { x: number; y: number } {
  if (mobilePanelFixed.value) {
    return { x: wrapper.clientWidth / 2, y: raw.y };
  }
  return { x: clampPanelX(raw.x, wrapper), y: raw.y };
}

/** Cordon vertical sous le panneau, centré sur l’abscisse du point (même X que chart-point-dot). */
function updateCordonLayout() {
  const host = getPositionHost();
  const panel = panelRef.value;
  const point = pointCoords.value;
  if (!host || !panel || !point || !layerReady.value) {
    cordonLayout.value = { left: 0, top: 0, visible: false };
    return;
  }

  let cordonTop: number;
  if (mobilePanelFixed.value) {
    // Mobile : offsets locaux (évite un top négatif si le panneau est hors chart-wrapper au 1er rendu).
    cordonTop = panel.offsetTop + panel.offsetHeight;
  } else {
    const hostRect = host.getBoundingClientRect();
    const pRect = panel.getBoundingClientRect();
    cordonTop = pRect.bottom - hostRect.top;
  }

  cordonLayout.value = {
    left: point.x,
    top: cordonTop,
    visible: true,
  };
}

function findNextEmptyIndex(from: number): number {
  const ps = arreteesStore.periodes;
  for (let i = from + 1; i < ps.length; i++) {
    if (!isPeriodeSaisie(ps[i])) return i;
  }
  for (let i = 0; i < ps.length; i++) {
    if (!isPeriodeSaisie(ps[i])) return i;
  }
  return -1;
}

/** Focus du champ montant, une fois le panneau positionné (rendu à jour). */
async function focusSalaryInput() {
  await nextTick();
  const input = salaryInputRef.value;
  if (!input) return;
  input.focus();
  input.select();
}

/**
 * Cordon placé sur la géométrie définitive du panneau : tout de suite, ou à la fin de son
 * animation d'apparition (le panneau grandit pendant l'animation, son bas se déplace).
 */
function placeCordonAfterPanelAnimation() {
  const panel = panelRef.value;
  const animating = panel?.getAnimations?.().some((a) => a.playState === 'running') === true;
  if (!panel || !animating) {
    updateCordonLayout();
    return;
  }
  const onEnd = (e: AnimationEvent) => {
    if (e.target !== panel) return;
    panel.removeEventListener('animationend', onEnd);
    panel.removeEventListener('animationcancel', onEnd);
    updateCordonLayout();
  };
  panel.addEventListener('animationend', onEnd);
  panel.addEventListener('animationcancel', onEnd);
}

async function updateAnchorPosition(options?: { animate?: boolean; pop?: boolean }) {
  const idx = arreteesStore.currentPeriodIndex;
  const raw = props.resolvePointCoords?.(idx) ?? null;
  const wrapper = getChartWrapper();

  if (!raw || !wrapper) {
    layerReady.value = false;
    pointCoords.value = null;
    panelCoords.value = null;
    cordonLayout.value = { left: 0, top: 0, visible: false };
    return;
  }

  mobilePanelFixed.value = isMobilePanel();

  if (options?.animate && pointCoords.value) {
    layerAnimating.value = true;
  }

  pointCoords.value = raw;
  panelCoords.value = computePanelCoords(raw, wrapper);
  layerReady.value = true;

  if (options?.pop) {
    popIn.value = false;
    await nextTick();
    popIn.value = true;
  }

  /** Mobile : cordon masqué pendant l'apparition du panneau, révélé à la fin de l'animation. */
  const hideCordonDuringPop = Boolean(options?.pop && mobilePanelFixed.value);
  if (hideCordonDuringPop) {
    cordonLayout.value = { left: pointCoords.value?.x ?? 0, top: 0, visible: false };
  }

  await nextTick();
  if (!hideCordonDuringPop) {
    updateCordonLayout();
  }

  requestAnimationFrame(() => {
    layerAnimating.value = false;
    placeCordonAfterPanelAnimation();
  });
}

async function advanceToPeriod(index: number, options?: { keepAmount?: boolean }) {
  arreteesStore.currentPeriodIndex = index;
  if (!options?.keepAmount) {
    const p = arreteesStore.periodes[index];
    salaryAmount.value = toFiniteNumber(p?.salaireVerse);
  }
  await updateAnchorPosition({ animate: true, pop: false });
  await focusSalaryInput();
}

function clearChartPointHighlight() {
  arreteesStore.currentPeriodIndex = -1;
}

function dismiss() {
  if (!visible.value) return;
  visible.value = false;
  layerReady.value = false;
  popIn.value = false;
  dismissedByUser.value = true;
  pointCoords.value = null;
  panelCoords.value = null;
  cordonLayout.value = { left: 0, top: 0, visible: false };
  clearChartPointHighlight();
  emit('dismissed');
}

async function show(index: number, options?: { pop?: boolean }) {
  if (visible.value && arreteesStore.currentPeriodIndex === index) {
    dismiss();
    return;
  }
  dismissedByUser.value = false;
  arreteesStore.currentPeriodIndex = index;
  const p = arreteesStore.periodes[index];
  salaryAmount.value = toFiniteNumber(p?.salaireVerse);
  visible.value = true;
  emit('opened');
  await updateAnchorPosition({ animate: false, pop: options?.pop ?? true });
  void focusSalaryInput();
}

async function submit() {
  const val = salaryAmount.value;
  if (!Number.isFinite(val) || val < 0 || arreteesStore.currentPeriodIndex < 0) return;

  arreteesStore.setSalaireVerse(arreteesStore.currentPeriodIndex, val);
  const next = findNextEmptyIndex(arreteesStore.currentPeriodIndex);
  if (next >= 0 && next !== arreteesStore.currentPeriodIndex) {
    await advanceToPeriod(next, { keepAmount: true });
  } else {
    visible.value = false;
    layerReady.value = false;
    popIn.value = false;
    dismissedByUser.value = true;
    pointCoords.value = null;
    panelCoords.value = null;
    cordonLayout.value = { left: 0, top: 0, visible: false };
    clearChartPointHighlight();
    emit('dismissed');
  }
}

/** Échap ferme le bloc affiché, sauf dans une fenêtre modale (qui se ferme elle-même). */
function onGlobalKeydown(e: KeyboardEvent) {
  const dansModale = e.target instanceof Element && e.target.closest('dialog') !== null;
  const affiche = visible.value && wizardStore.currentStep === 4;
  if (e.key === 'Escape' && affiche && !dansModale) {
    e.preventDefault();
    e.stopPropagation();
    dismiss();
  }
}

function observeChartWrapper() {
  const host = document.querySelector('.curve-host');
  if (!host || typeof ResizeObserver === 'undefined') return;
  resizeObserver = new ResizeObserver(() => {
    if (visible.value) void updateAnchorPosition();
  });
  resizeObserver.observe(host);
}

function onMobileMqChange() {
  if (visible.value) void updateAnchorPosition();
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown, true);
  observeChartWrapper();
  if (typeof window.matchMedia === 'function') {
    mobileMq = window.matchMedia(PETIT_ECRAN);
    mobileMq.addEventListener('change', onMobileMqChange);
  }
});

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown, true);
  mobileMq?.removeEventListener('change', onMobileMqChange);
  resizeObserver?.disconnect();
});

defineExpose({
  show,
  dismiss,
  reposition: async () => {
    const inputHadFocus =
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement.closest('#floating-input-block') != null;
    await updateAnchorPosition();
    if (visible.value && inputHadFocus) await focusSalaryInput();
  },
  isVisible: () => visible.value,
  isDismissedByUser: () => dismissedByUser.value,
});
</script>

<template>
  <div
    v-if="currentPeriod && visible"
    class="floating-saisie-layer"
    :class="{
      'floating-saisie-layer--ready': layerReady,
      'floating-saisie-layer--animating': layerAnimating,
      'floating-saisie-layer--mobile': mobilePanelFixed,
    }"
    aria-hidden="false"
  >
    <div class="chart-point-marker" :style="markerStyle" aria-hidden="true">
      <span class="chart-point-ring" />
      <span class="chart-point-dot" />
    </div>

    <div class="floating-cordon-vertical" :style="cordonStyle" aria-hidden="true" />

    <div
      id="floating-input-block"
      ref="panelRef"
      class="floating-input-block floating-input-block--external-cordon"
      :class="{ 'floating-input-block--pop': popIn }"
      :style="panelStyle"
      role="dialog"
      :aria-label="`Saisie du salaire pour ${currentPeriod.label}`"
    >
      <button
        id="floating-block-close"
        type="button"
        class="floating-block-close"
        aria-label="Fermer la saisie"
        @click="dismiss"
      >
        ×
      </button>
      <div class="floating-label">
        <span id="floating-period-label">{{ currentPeriod.label }}</span>
        <AppTooltip
          id="floating-info-icon"
          :content="WIZARD_LABELS.floatingSalaryInputTooltip"
          variant="compact"
          position="top"
          trigger-aria-label="Aide saisie salaire"
        />
      </div>
      <div class="input-with-unit floating-input">
        <NumericInput
          id="floating-salary-input"
          ref="salaryInputRef"
          v-model="salaryAmount"
          mode="decimal"
          :min="0"
          placeholder="0,00"
          aria-label="Salaire brut total du mois"
          @keydown.enter.prevent="submit"
        />
        <span class="input-unit">€</span>
      </div>
      <p v-if="currentPeriod.salaireDu > 0" class="floating-du-detail">
        Dû : {{ formatMensuelDuAvecDetail(currentPeriod) }}
      </p>
      <p id="floating-hint-text" class="floating-hint floating-hint--compact">
        <span class="floating-hint-line">{{ WIZARD_LABELS.floatingHintEnterLine }}</span>
        <span class="floating-hint-line">{{ WIZARD_LABELS.floatingHintEscapeLine }}</span>
      </p>
    </div>
  </div>
</template>

<style scoped>
/* Bloc flottant pour saisie */
.floating-input-block {
  position: absolute;
  left: 0;
  top: 0;
  transform: translate(-50%, calc(-100% - 36px));
  background: white;
  padding: 20px;
  padding-top: 36px;
  border-radius: var(--charte-radius-none);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.12);
  border: 2px solid var(--charte-color-primary);
  z-index: 2;
  min-width: 280px;
  max-width: min(320px, 92vw);
  pointer-events: auto;
  opacity: 1;
}

.floating-input-block::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -34px;
  width: 2px;
  height: 34px;
  background: linear-gradient(
    to bottom,
    var(--charte-color-primary),
    var(--charte-color-primary-soft)
  );
  transform: translateX(-50%);
  border-radius: 1px;
}

.floating-input-block--pop {
  animation: floating-block-pop 0.4s cubic-bezier(0.34, 1.4, 0.64, 1);
}

/* Bouton fermer (mobile + desktop) */
.floating-block-close {
  position: absolute;
  top: 8px;
  right: 10px;
  width: 36px;
  height: 36px;
  min-width: 36px;
  min-height: 36px;
  padding: 0;
  border: none;
  background: var(--charte-color-neutral-100);
  color: var(--charte-color-neutral-600);
  font-size: 1.5rem;
  line-height: 1;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    background 0.2s,
    color 0.2s;
  -webkit-tap-highlight-color: transparent;
}

.floating-block-close:hover,
.floating-block-close:focus {
  background: var(--charte-color-neutral-200);
  color: var(--charte-color-text);
}

@media (pointer: fine) {
  .floating-block-close {
    width: 28px;
    height: 28px;
    min-width: 28px;
    min-height: 28px;
    font-size: 1.25rem;
  }
}

@media (max-width: 768px) {
  .floating-block-close {
    width: 44px;
    height: 44px;
    min-width: 44px;
    min-height: 44px;
    top: 6px;
    right: 6px;
    font-size: 1.75rem;
  }
}

.floating-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-weight: 600;
  color: var(--charte-color-text);
  font-size: 1rem;
}

.floating-input {
  margin-bottom: 8px;
}

.floating-hint {
  margin: 8px 0 0 0;
  font-size: 0.85rem;
  color: var(--charte-color-neutral-600);
  text-align: center;
}

.floating-hint--compact {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  margin-top: 6px;
  font-size: 0.72rem;
  line-height: 1.25;
  color: var(--charte-color-text-muted);
}

.floating-hint--compact .floating-hint-line {
  display: block;
}

.floating-hint kbd {
  background: var(--charte-color-neutral-100);
  border: 1px solid var(--charte-color-neutral-300);
  border-radius: 0;
  padding: 2px 6px;
  font-family: monospace;
  font-size: 0.85em;
}

.floating-saisie-layer {
  position: absolute;
  inset: 0;
  z-index: 12;
  pointer-events: none;
}

.floating-saisie-layer .floating-input-block {
  pointer-events: auto;
  z-index: 15;
}

.floating-saisie-layer .chart-point-marker {
  position: absolute;
  z-index: 14;
  pointer-events: none;
}

.floating-saisie-layer--ready .chart-point-ring,
.floating-saisie-layer--ready .chart-point-dot {
  opacity: 1;
}

.floating-saisie-layer--animating .chart-point-marker,
.floating-saisie-layer--animating .floating-input-block {
  transition:
    left 0.42s cubic-bezier(0.4, 0, 0.2, 1),
    top 0.42s cubic-bezier(0.4, 0, 0.2, 1);
}

.floating-input-block--external-cordon::after {
  display: none !important;
}

.floating-cordon-vertical {
  position: absolute;
  width: 2px;
  height: 34px;
  transform: translateX(-50%);
  background: linear-gradient(
    to bottom,
    var(--charte-color-primary),
    var(--charte-color-primary-soft)
  );
  border-radius: 1px;
  pointer-events: none;
  z-index: 13;
}

.floating-saisie-layer--animating .floating-cordon-vertical {
  transition:
    left 0.42s cubic-bezier(0.4, 0, 0.2, 1),
    top 0.42s cubic-bezier(0.4, 0, 0.2, 1);
}

.chart-point-ring {
  position: absolute;
  left: 0;
  top: 0;
  width: 22px;
  height: 22px;
  margin: -11px 0 0 -11px;
  border: 2px solid var(--charte-color-primary);
  border-radius: 50%;
  opacity: 0;
  transform: scale(0.6);
  animation: chart-point-ring-pulse 1.6s ease-out infinite;
}

.chart-point-dot {
  position: absolute;
  left: 0;
  top: 0;
  width: 10px;
  height: 10px;
  margin: -5px 0 0 -5px;
  background: var(--charte-color-primary);
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 0 2px var(--charte-color-primary-border);
  opacity: 0;
}

@keyframes chart-point-ring-pulse {
  0%,
  100% {
    transform: scale(0.85);
    opacity: 0.55;
  }

  50% {
    transform: scale(1.15);
    opacity: 1;
  }
}

@media (max-width: 768px) {
  .floating-saisie-layer--mobile .floating-input-block {
    width: min(300px, calc(100% - 1.5rem));
    max-width: min(300px, calc(100% - 1.5rem));
  }
}
</style>
