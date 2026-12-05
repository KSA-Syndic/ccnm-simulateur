import { ref } from 'vue';
import { useArreteesStore } from '../stores/arretees';
import { aggregateArreteesParAnneeFromPeriodeLabels } from '../domain/arretees/aggregateFromPeriodes';
import type { ExportDocumentsPayload } from '../domain/pdf/exportDocumentsPayload';
import { buildMiseEnDemeureWordHtml } from '../domain/word/miseEnDemeureLetter';
import { downloadWordDocument } from '@/infra/browser';

export function useWordGeneration() {
  const generating = ref(false);

  function generateWord(data: ExportDocumentsPayload): void {
    generating.value = true;
    try {
      const arretees = useArreteesStore();
      const { detailsParAnnee, totalArretees } = aggregateArreteesParAnneeFromPeriodeLabels(
        arretees.periodes,
      );
      const html = buildMiseEnDemeureWordHtml(data, {
        detailsParAnnee,
        totalArretees,
        surSMHSeul: arretees.surSMHSeul,
      });
      downloadWordDocument(html, 'mise_en_demeure');
    } finally {
      generating.value = false;
    }
  }

  return { generating, generateWord };
}
