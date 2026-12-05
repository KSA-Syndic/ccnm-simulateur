<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { AppTooltip } from '@/components/ui';
import { type CONFIG } from '@/domain/config';
import { escapeHTML } from '@/domain/utils/format';
import { clampNumber } from '@/domain/input/numericSanitize';

const props = defineProps<{
  critere: (typeof CONFIG.CRITERES)[number];
  critereIndex: number;
  modelValue: number;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

const wrapperRef = ref<HTMLElement | null>(null);
const scrollRef = ref<HTMLElement | null>(null);

const tooltipHtml = computed(() => {
  const text = String(props.critere.description ?? '').trim();
  if (!text) return '';
  return `<p>${escapeHTML(text)}</p>`;
});

function updateRouletteDisplay() {
  const scroll = scrollRef.value;
  const wrapper = wrapperRef.value;
  if (!scroll || !wrapper) return;
  const firstValue = scroll.querySelector('.roulette-value') as HTMLElement | null;
  const rootFont = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const itemWidth = firstValue?.offsetWidth ?? rootFont * 12;
  const wrapperWidth = Math.max(wrapper.offsetWidth, itemWidth);
  const centerOffset = wrapperWidth / 2 - itemWidth / 2;
  const value = props.modelValue;
  const offset = -((value - 1) * itemWidth) + centerOffset;
  scroll.style.transform = `translateX(${offset}px)`;
}

let resizeScheduled = false;
function scheduleRouletteLayout() {
  if (resizeScheduled) return;
  resizeScheduled = true;
  requestAnimationFrame(() => {
    resizeScheduled = false;
    updateRouletteDisplay();
  });
}

function onWindowResize() {
  scheduleRouletteLayout();
}

const fullDesc = computed(() => {
  const d = props.critere.degres[props.modelValue as keyof typeof props.critere.degres];
  return d ?? '';
});

watch(
  () => [props.modelValue, props.critereIndex, props.critere.id],
  () => {
    void nextTick(() => updateRouletteDisplay());
  },
);

onMounted(() => {
  void nextTick(() => updateRouletteDisplay());
  window.addEventListener('resize', onWindowResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', onWindowResize);
});

function clampDeg(v: number): number {
  return clampNumber(Math.round(v), 1, 10);
}

function change(delta: number) {
  emit('update:modelValue', clampDeg(props.modelValue + delta));
}

function setValue(v: number) {
  emit('update:modelValue', clampDeg(v));
}

function onWheel(ev: WheelEvent) {
  const delta = ev.deltaX !== 0 ? ev.deltaX : ev.deltaY;
  if (delta > 0) change(1);
  else if (delta < 0) change(-1);
}

const touchStartX = ref(0);

function onTouchStart(e: TouchEvent) {
  touchStartX.value = e.touches[0]?.clientX ?? 0;
}

function onTouchEnd(e: TouchEvent) {
  const endX = e.changedTouches[0]?.clientX ?? touchStartX.value;
  const dx = endX - touchStartX.value;
  if (Math.abs(dx) > 40) {
    if (dx < 0) change(1);
    else change(-1);
  }
}

function labelFor(deg: number): string {
  return String(props.critere.labels[deg as keyof typeof props.critere.labels] ?? '');
}
</script>

<template>
  <div class="roulette-item" :data-critere="critereIndex">
    <div class="roulette-header">
      <div class="roulette-label">
        {{ critere.nom }}
        <AppTooltip
          v-if="tooltipHtml"
          :content="tooltipHtml"
          variant="compact"
          position="top"
          :trigger-aria-label="`Aide : ${critere.nom}`"
        />
      </div>
      <div class="degree-badge">
        Degré <span :id="`degree-label-${critereIndex}`">{{ modelValue }}</span
        >/10
      </div>
    </div>
    <div
      :id="`roulette-${critereIndex}`"
      ref="wrapperRef"
      class="roulette-wrapper"
      @wheel.prevent="onWheel"
      @touchstart.passive="onTouchStart"
      @touchend="onTouchEnd"
    >
      <button
        type="button"
        class="roulette-chevron chevron-up"
        aria-label="Degré précédent"
        @click.stop="change(-1)"
      />
      <div class="roulette-indicator" aria-hidden="true" />
      <div :id="`scroll-${critereIndex}`" ref="scrollRef" class="roulette-scroll">
        <button
          v-for="deg in 10"
          :key="deg"
          type="button"
          class="roulette-value"
          :class="{ selected: deg === modelValue }"
          :data-value="deg"
          :aria-pressed="deg === modelValue"
          :aria-label="`${critere.nom} — degré ${deg} : ${labelFor(deg)}`"
          @click="setValue(deg)"
        >
          <span class="degree-number">{{ deg }}</span>
          <span class="degree-text">{{ labelFor(deg) }}</span>
        </button>
      </div>
      <button
        type="button"
        class="roulette-chevron chevron-down"
        aria-label="Degré suivant"
        @click.stop="change(1)"
      />
    </div>
    <div :id="`full-desc-${critereIndex}`" class="roulette-full-description">
      <p>{{ fullDesc }}</p>
    </div>
  </div>
</template>

<style scoped>
.roulette-item {
  display: flex;
  flex-direction: column;
  background: var(--charte-color-neutral-100);
  border-radius: var(--charte-radius-none);
  padding: 15px;
  border: 1px solid var(--charte-color-neutral-200);
}

.roulette-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 15px;
}

.roulette-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  font-size: 1rem;
  color: var(--charte-color-text);
}

/* Badge du degré sélectionné */
.degree-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--charte-color-primary);
  color: white;
  padding: 6px 14px;
  border-radius: 0;
  font-weight: 700;
  font-size: 0.95rem;
}

/* Roulette / Tambour horizontal */
.roulette-wrapper {
  position: relative;
  width: 100%;
  height: auto;
  min-height: 5.5em;
  overflow: hidden;
  border-radius: var(--charte-radius-none);
  background: white;
  border: 2px solid var(--charte-color-neutral-300);
  cursor: pointer;
  user-select: none;
}

/* Masques d'opacité (dégradés) gauche/droite */
.roulette-wrapper::before,
.roulette-wrapper::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: 60px;
  pointer-events: none;
  z-index: 2;
}

.roulette-wrapper::before {
  left: 0;
  background: linear-gradient(to right, white 0%, rgba(255, 255, 255, 0.8) 40%, transparent 100%);
}

.roulette-wrapper::after {
  right: 0;
  background: linear-gradient(to left, white 0%, rgba(255, 255, 255, 0.8) 40%, transparent 100%);
}

/* Indicateur central */
.roulette-indicator {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 12em;
  transform: translateX(-50%);
  background: var(--charte-color-primary-tint);
  border-left: 2px solid var(--charte-color-primary);
  border-right: 2px solid var(--charte-color-primary);
  pointer-events: none;
  z-index: 1;
}

/* Liste des valeurs - horizontal */
.roulette-scroll {
  display: flex;
  align-items: stretch;
  transition: transform var(--charte-motion-duration-normal) var(--charte-motion-easing-standard);
  min-height: 100%;
  /* Laisse passer les clics vers les chevrons (souvent au-dessus en empilement sur mobile) */
  pointer-events: none;
  position: relative;
  z-index: 0;
}

.roulette-value {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 12em;
  padding: 0.6em 1em;
  text-align: center;
  transition: var(--charte-motion-duration-fast) var(--charte-motion-easing-standard);
  flex-shrink: 0;
  pointer-events: auto;
}

.roulette-value .degree-number {
  font-size: 1.4em;
  font-weight: 700;
  color: var(--charte-color-text-muted);
  margin-bottom: 0.2em;
  flex-shrink: 0;
  line-height: 1.2;
  transition: var(--charte-motion-duration-fast) var(--charte-motion-easing-standard);
}

.roulette-value .degree-text {
  font-size: 0.85em;
  line-height: 1.5;
  color: var(--charte-color-text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  padding-bottom: 0.15em;
  transition: var(--charte-motion-duration-fast) var(--charte-motion-easing-standard);
}

.roulette-value.selected .degree-number {
  color: var(--charte-color-primary);
  font-size: 1.6em;
}

.roulette-value.selected .degree-text {
  color: var(--charte-color-text);
  font-weight: 600;
}

/* Description complète sous la roulette */
.roulette-full-description {
  margin-top: 12px;
  padding: 12px 15px;
  background: white;
  border-radius: var(--charte-radius-none);
  border-left: 3px solid var(--charte-color-primary);
}

.roulette-full-description p {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--charte-color-text);
}

@media (max-width: 768px) {
  .roulette-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .degree-badge {
    align-self: flex-end;
  }

  /* Réduire légèrement la taille des cases sur tablette */
  .roulette-value {
    width: 11em;
    font-size: 0.95em;
  }

  .roulette-indicator {
    width: 11em;
  }

  .roulette-full-description {
    padding: 10px 12px;
  }

  .roulette-full-description p {
    font-size: 0.85rem;
  }
}

@media (max-width: 480px) {
  .roulette-value {
    width: 10em;
    font-size: 0.9em;
  }

  .roulette-indicator {
    width: 10em;
  }
}

/* Chevrons : zone tactile 44px, triangle en ::before (remplace main.css + extensions.css). */
.roulette-chevron {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 20;
  pointer-events: auto;
  width: 44px;
  height: 44px;
  min-width: 44px;
  min-height: 44px;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  opacity: 0.7;
  transition: var(--charte-motion-duration-fast) var(--charte-motion-easing-standard);
}

.roulette-chevron:hover {
  opacity: 1;
}

.roulette-chevron.chevron-up {
  left: 10px;
}

.roulette-chevron.chevron-down {
  right: 10px;
}

.roulette-chevron::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  transform: translate(-50%, -50%);
  border-top: 10px solid transparent;
  border-bottom: 10px solid transparent;
}

.roulette-chevron.chevron-up::before {
  border-right: 12px solid var(--charte-color-primary);
}

.roulette-chevron.chevron-down::before {
  border-left: 12px solid var(--charte-color-primary);
}

.roulette-value {
  cursor: pointer;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
}

.roulette-value:not(.selected):hover {
  opacity: 0.85;
}
</style>
