<script setup lang="ts">
import { computed } from 'vue';
import { useAgreementStore } from '../../stores/agreement';
import { useSituationStore } from '../../stores/situation';
import { resolvePrimeSemanticId, type PrimeDef } from '../../domain/agreements/agreement';
import { NumericInput, AppTooltip } from '../../components/ui';
import AccordBadge from './AccordBadge.vue';
import { CONFIG } from '../../domain/config';
import { buildPrimeConditionTooltip } from '../../domain/tooltip/builders';
import {
  getPrimesHoraires,
  resolvePrimeDefaultHours,
  resolvePrimeOfficialValue,
  shouldShowPrimeHoursField,
  shouldShowPrimeOfficialValueField,
} from '../../domain/agreements/primeUiDefaults';
import { roundHourlyRate } from '../../domain/utils/rounding';
import { nationalPrimeOverrideValue } from '../../domain/convention/nationalModalityState';

const agreementStore = useAgreementStore();
const situationStore = useSituationStore();

const conventionLabel = computed(() => CONFIG.TOOLTIP_TEXTS.origins.ccnm);

const doc = computed(() => agreementStore.activeAgreement);

const hourlyPrimes = computed(() => getPrimesHoraires(doc.value));

function hoursKey(p: PrimeDef): string {
  return p.stateKeyHeures ?? '';
}

function hoursModel(p: PrimeDef): number {
  const k = hoursKey(p);
  const v = agreementStore.inputs[k];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  return resolvePrimeDefaultHours(p);
}

function setHours(p: PrimeDef, v: number) {
  const k = hoursKey(p);
  if (!k) return;
  agreementStore.inputs = { ...agreementStore.inputs, [k]: v };
}

function semanticId(p: PrimeDef): string {
  return resolvePrimeSemanticId(p);
}

function officialRateModel(p: PrimeDef): number {
  return roundHourlyRate(
    nationalPrimeOverrideValue(
      situationStore.nationalPrimeOverrides,
      semanticId(p),
      resolvePrimeOfficialValue(p) ?? 0,
    ),
  );
}

function setOfficialRate(p: PrimeDef, v: number) {
  const sid = semanticId(p);
  if (!sid) return;
  situationStore.nationalPrimeOverrides = {
    ...situationStore.nationalPrimeOverrides,
    [sid]: roundHourlyRate(v),
  };
}

function setActif(p: PrimeDef, on: boolean) {
  const k = p.stateKeyActif;
  if (!k) return;
  agreementStore.inputs = { ...agreementStore.inputs, [k]: on };
  if (on) agreementStore.seedPrime(p);
}

function isActif(p: PrimeDef): boolean {
  const k = p.stateKeyActif;
  return k ? !!agreementStore.inputs[k] : false;
}

function primeTooltipHtml(p: PrimeDef): string {
  const activeDoc = doc.value;
  if (!activeDoc) return '';
  return buildPrimeConditionTooltip(
    CONFIG.TOOLTIP_TEXTS,
    conventionLabel.value,
    {
      id: p.id,
      label: p.label,
      semanticId: p.semanticId,
      tooltip: p.tooltip,
      valueType: p.valueType,
      valeurAccord: p.valeurAccord ?? null,
      unit: p.unit,
      conditionTexte: p.conditionTexte,
      sourceArticle: p.sourceArticle,
    },
    { isAccordPrime: true, agreement: activeDoc },
  );
}

function officialValueAriaLabel(p: PrimeDef): string {
  return `Valeur officielle — ${p.label}`;
}
</script>

<template>
  <template v-if="hourlyPrimes.length && doc">
    <div v-for="p in hourlyPrimes" :key="p.id" class="form-group">
      <label class="checkbox-label">
        <input
          type="checkbox"
          class="book-checkbox"
          :checked="isActif(p)"
          @change="setActif(p, ($event.target as HTMLInputElement).checked)"
        />
        <span>{{ p.label }} <AccordBadge :agreement="doc" /></span>
        <AppTooltip :content="primeTooltipHtml(p)" variant="result" position="top" />
      </label>
      <div v-if="isActif(p)" class="sub-field sub-field-inline sub-field-stack">
        <div v-if="shouldShowPrimeHoursField(p)" class="input-with-unit">
          <NumericInput
            :model-value="hoursModel(p)"
            mode="decimal"
            :min="0"
            :aria-label="`Heures — ${p.label}`"
            @update:model-value="(v) => setHours(p, v)"
          />
          <span class="input-unit">heures/mois</span>
        </div>
        <div v-if="shouldShowPrimeOfficialValueField(p)" class="input-with-unit">
          <NumericInput
            :model-value="officialRateModel(p)"
            mode="decimal"
            :min="0"
            :aria-label="officialValueAriaLabel(p)"
            @update:model-value="(v) => setOfficialRate(p, v)"
          />
          <span class="input-unit">{{ p.unit }}</span>
        </div>
      </div>
    </div>
  </template>
</template>
