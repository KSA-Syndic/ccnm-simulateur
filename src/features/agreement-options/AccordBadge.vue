<script setup lang="ts">
import { computed } from 'vue';
import type { AccordLike } from '../../domain/tooltip/builders';
import { getAccordNomCourt } from '../../domain/tooltip/builders';
import { ACCORD_BADGE_TOOLTIP_TITLE } from '../../domain/ui/labels';

const props = defineProps<{
  agreement: AccordLike | null | undefined;
}>();

const nom = computed(() => getAccordNomCourt(props.agreement) || 'Accord');
</script>

<template>
  <span
    class="accord-badge"
    :title="ACCORD_BADGE_TOOLTIP_TITLE"
    :aria-label="`Accord d'entreprise : ${nom}`"
    >🏢 {{ nom }}</span
  >
</template>

<style scoped>
/* Badge accord dans les détails (générique) */
.accord-badge {
  display: inline-block;
  white-space: nowrap;
  margin-left: 6px;
  padding: 2px 6px;
  background: var(--charte-color-primary-tint);
  color: var(--charte-color-primary);
  font-size: 0.85em;
  font-weight: 500;
}
</style>
