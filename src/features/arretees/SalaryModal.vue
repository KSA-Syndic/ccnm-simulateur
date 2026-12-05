<script setup lang="ts">
import { computed, ref } from 'vue';
import { AppModal, NumericInput } from '../../components/ui';
import { useArreteesStore } from '../../stores/arretees';
import { formatMensuelDuComposantes } from '../../domain/arretees/formatDuDetail';
import { SAISIE_GROUPEE_LABELS as L } from '../../domain/ui/labels';
import { formatMoney } from '../../domain/utils/format';

const arreteesStore = useArreteesStore();
const open = ref(false);

/** Montant par mois (0 : non saisi), copie de travail validée par « Enregistrer ». */
const valeurs = ref<number[]>([]);
const montantGroupe = ref(0);
const debut = ref(0);
const fin = ref(0);
const seulementVides = ref(true);
const retour = ref('');

const periodes = computed(() => arreteesStore.periodes);

function show() {
  valeurs.value = periodes.value.map((p) => p.salaireVerse ?? 0);
  const premierVide = valeurs.value.findIndex((v) => !(v > 0));
  debut.value = Math.max(0, premierVide);
  fin.value = Math.max(0, periodes.value.length - 1);
  montantGroupe.value = 0;
  retour.value = '';
  open.value = true;
}

function appliquer() {
  if (!(montantGroupe.value > 0)) return;
  const [de, a] = debut.value <= fin.value ? [debut.value, fin.value] : [fin.value, debut.value];
  let n = 0;
  for (let i = de; i <= a; i++) {
    if (seulementVides.value && valeurs.value[i]! > 0) continue;
    valeurs.value[i] = montantGroupe.value;
    n++;
  }
  retour.value = L.appliques(n);
}

function save() {
  const modifs: Record<string, number | null> = {};
  periodes.value.forEach((p, i) => {
    const v = valeurs.value[i] ?? 0;
    const avant = p.salaireVerse ?? 0;
    if (p.periodKey && v !== avant) modifs[p.periodKey] = v > 0 ? v : null;
  });
  arreteesStore.setSalairesVerses(modifs);
  open.value = false;
}

defineExpose({ show });
</script>

<template>
  <AppModal :open="open" :title="L.titre" @close="open = false">
    <div v-if="open" class="salary-modal-body">
      <section class="salary-modal-groupe" :aria-label="L.remplirTitre">
        <h3 class="salary-modal-groupe-titre">{{ L.remplirTitre }}</h3>
        <p class="salary-modal-groupe-aide">{{ L.remplirAide }}</p>
        <div class="salary-modal-groupe-champs">
          <label class="salary-modal-groupe-champ">
            <span>{{ L.montant }}</span>
            <span class="input-with-unit">
              <NumericInput v-model="montantGroupe" mode="decimal" :min="0" placeholder="0,00" />
              <span class="input-unit">€</span>
            </span>
          </label>
          <label class="salary-modal-groupe-champ">
            <span>{{ L.du }}</span>
            <select v-model.number="debut" class="book-select">
              <option v-for="(p, i) in periodes" :key="p.periodKey" :value="i">
                {{ p.label }}
              </option>
            </select>
          </label>
          <label class="salary-modal-groupe-champ">
            <span>{{ L.au }}</span>
            <select v-model.number="fin" class="book-select">
              <option v-for="(p, i) in periodes" :key="p.periodKey" :value="i">
                {{ p.label }}
              </option>
            </select>
          </label>
        </div>
        <div class="salary-modal-groupe-actions">
          <label class="checkbox-label">
            <input v-model="seulementVides" type="checkbox" class="book-checkbox" />
            <span>{{ L.seulementVides }}</span>
          </label>
          <button
            type="button"
            class="book-btn btn-secondary"
            :disabled="!(montantGroupe > 0)"
            @click="appliquer"
          >
            {{ L.appliquer }}
          </button>
        </div>
        <p v-if="retour" class="salary-modal-groupe-retour" role="status">{{ retour }}</p>
      </section>

      <div v-for="(period, i) in periodes" :key="period.periodKey" class="salary-modal-row">
        <span class="salary-modal-label">{{ period.label }}</span>
        <div class="salary-modal-field input-with-unit">
          <NumericInput
            :model-value="valeurs[i] ?? 0"
            mode="decimal"
            :min="0"
            :placeholder="L.nonSaisi"
            :aria-label="`${L.montant} — ${period.label}`"
            @update:model-value="(v) => (valeurs[i] = v)"
          />
          <span class="input-unit">€</span>
        </div>
        <p class="salary-modal-due">
          Dû&nbsp;: {{ formatMoney(period.salaireDu) }}
          <template v-if="formatMensuelDuComposantes(period)">
            <span class="salary-modal-due-detail"> — {{ formatMensuelDuComposantes(period) }}</span>
          </template>
        </p>
      </div>
    </div>
    <template #footer>
      <button type="button" class="book-btn btn-secondary" @click="open = false">
        {{ L.annuler }}
      </button>
      <button type="button" class="book-btn btn-primary" @click="save">{{ L.enregistrer }}</button>
    </template>
  </AppModal>
</template>

<style scoped>
.salary-modal-groupe {
  padding: 0.75rem;
  margin-bottom: 0.5rem;
  background: var(--charte-color-background-subtle);
  border: 1px solid var(--charte-color-border);
}
.salary-modal-groupe-titre {
  margin: 0 0 0.25rem;
  font-size: 0.95rem;
}
.salary-modal-groupe-aide {
  margin: 0 0 0.6rem;
  font-size: 0.8rem;
  color: var(--charte-color-text-muted);
}
.salary-modal-groupe-champs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
  gap: 0.5rem;
}
.salary-modal-groupe-champ {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.8rem;
  font-weight: 500;
}
.salary-modal-groupe-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.6rem;
}
.salary-modal-groupe-retour {
  margin: 0.4rem 0 0;
  font-size: 0.8rem;
  color: var(--charte-color-success-text);
}
.salary-modal-body {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  max-height: 60vh;
  overflow-y: auto;
  margin: -0.25rem 0;
}
.salary-modal-row {
  display: grid;
  grid-template-columns: minmax(4.75rem, auto) minmax(0, 1fr);
  align-items: center;
  gap: 0.15rem 0.5rem;
  padding: 0.35rem 0;
  border-bottom: 1px solid var(--charte-color-neutral-200);
}
.salary-modal-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.salary-modal-label {
  font-weight: 500;
  font-size: 0.9rem;
  white-space: nowrap;
}
.salary-modal-field {
  justify-self: end;
  min-width: 0;
}
.salary-modal-due {
  grid-column: 1 / -1;
  margin: 0;
  color: var(--charte-color-text-muted);
  font-size: 0.78rem;
  line-height: 1.3;
}
.salary-modal-due-detail {
  font-weight: 400;
}
</style>
