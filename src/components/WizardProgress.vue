<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useWizardNavigation } from '../composables/useWizardNavigation';
import { useWizardStore } from '../stores/wizard';

const { currentStep, steps, goToStep } = useWizardNavigation();
const wizard = useWizardStore();
const { maxStepReached } = storeToRefs(wizard);

/** L’étape 4 reste visible dans le stepper une fois débloquée. */
const visibleSteps = computed(() =>
  steps.filter((s) => !('optional' in s && s.optional) || maxStepReached.value >= s.num),
);
</script>

<template>
  <nav class="wizard-progress" aria-label="Étapes du simulateur" role="list">
    <template v-for="(step, idx) in visibleSteps" :key="step.num">
      <div
        class="progress-step"
        :class="{
          completed: maxStepReached > step.num,
          active: currentStep === step.num,
          clickable: step.num <= maxStepReached,
        }"
        :data-step="step.num"
        :aria-current="currentStep === step.num ? 'step' : undefined"
        role="listitem"
        @click="goToStep(step.num)"
      >
        <span class="progress-dot">{{ step.num }}</span>
        <span class="progress-label">{{ step.label }}</span>
      </div>
      <div v-if="idx < visibleSteps.length - 1" class="progress-line" />
    </template>
  </nav>
</template>

<style scoped>
.wizard-progress {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 20px 30px;
  background: var(--charte-color-neutral-100);
  border-bottom: 1px solid var(--charte-color-neutral-200);
}

.progress-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  cursor: default;
  transition: var(--charte-motion-duration-fast) var(--charte-motion-easing-standard);
}

.progress-step.clickable {
  cursor: pointer;
}

.progress-step.clickable:hover .progress-dot {
  transform: scale(1.05);
}

.progress-dot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: var(--charte-color-neutral-300);
  color: var(--charte-color-text-muted);
  border-radius: 50%;
  font-weight: 600;
  font-size: 0.95rem;
  transition: var(--charte-motion-duration-normal) var(--charte-motion-easing-standard);
}

.progress-step.completed .progress-dot {
  background: var(--charte-color-success);
  color: white;
}

.progress-step.completed .progress-dot::after {
  content: '✓';
  font-size: 0.8rem;
}

.progress-step.completed .progress-dot {
  font-size: 0;
}

.progress-label {
  font-size: 0.75rem;
  color: var(--charte-color-text-muted);
  font-weight: 500;
  transition: var(--charte-motion-duration-fast) var(--charte-motion-easing-standard);
}

.progress-step.completed .progress-label {
  color: var(--charte-color-success);
}

.progress-line {
  flex: 1;
  height: 3px;
  background: var(--charte-color-neutral-300);
  margin: 0 10px;
  margin-top: 16px; /* Centre sur le dot (36px/2 - 3px/2) */
  max-width: 60px;
  transition: var(--charte-motion-duration-normal) var(--charte-motion-easing-standard);
}

.progress-line.completed {
  background: var(--charte-color-success);
}

@media (max-width: 768px) {
  .wizard-progress {
    padding: 12px 14px;
  }
}
</style>
