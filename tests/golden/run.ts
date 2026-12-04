/**
 * Exécution des scénarios golden et projection sur ce que voit l'utilisateur (montants, libellés,
 * infobulles, documents). Seul ce fichier suit les déplacements de code du refacto : les fichiers
 * `__golden__/` ne doivent pas bouger.
 */
import { createHash } from 'node:crypto';
import { jsPDF } from 'jspdf';
import '@/accords';
import { getNbMoisImpose } from '@/domain/agreements/interface';
import { resolveActiveAgreement } from '@/domain/agreements/registry';
import { getGroupeForClasse } from '@/domain/classification/engine';
import {
  computePdfRemunerationBreakdown,
  resolveWizardRemunerationElements,
  resolveWizardTauxHoraireBase,
} from '@/domain/remuneration/compute';
import { aggregateRemunerationDetails } from '@/domain/remuneration/aggregate';
import { buildResultHintBlocks, buildSmhAssietteHintBlocks } from '@/domain/hints/engine';
import { projectSalaryTotals } from '@/domain/evolution/projection';
import {
  buildMonthlyPeriods,
  enrichPeriodesSalaireDuMensuel,
  resolveDateRupture,
} from '@/domain/arretees/timeline';
import {
  aggregateArreteesParAnneeFromPeriodeLabels,
  buildArreteesSummaryFromPeriodes,
} from '@/domain/arretees/aggregateFromPeriodes';
import { buildArreteesLegalNotes } from '@/domain/legal/arreteesLegalNotes';
import { importPdfAutoTable } from '@/domain/pdf/jsPdfHelpers';
import { renderArreteesAnnex } from '@/domain/pdf/arreteesAnnex';
import { buildMiseEnDemeureWordHtml } from '@/domain/word/miseEnDemeureLetter';
import { buildPdfArrieresAnalyticsPayload } from '@/infra/analytics';
import type { ElementResult } from '@/domain/types';
import type { ArreteesScenario, RemunerationScenario } from './scenarios';

function detailView(d: ElementResult, full: boolean) {
  return {
    semanticId: d.semanticId,
    label: d.label,
    kind: d.kind,
    source: d.source,
    amount: d.amount,
    inclusDansSMH: d.inclusDansSMH,
    ...(full
      ? {
          sourceArticle: d.sourceArticle ?? null,
          conditionTexte: d.conditionTexte ?? null,
          tooltip: d.tooltip ?? null,
        }
      : {}),
  };
}

function aggView(details: ElementResult[], baseSMH: number, nbMois: number) {
  const agg = aggregateRemunerationDetails(details, baseSMH, nbMois);
  return {
    baseSMH: agg.baseSMH,
    totalAnnual: agg.totalAnnual,
    totalMonthly: agg.totalMonthly,
    includedInSmh: agg.includedInSmhItems.map((d) => `${d.label} = ${d.amount}`),
    sections: agg.sections.map((s) => ({
      label: s.label,
      subtotal: s.subtotal,
      items: s.items.map((d) => `${d.label} = ${d.amount}`),
    })),
  };
}

export function runRemuneration(s: RemunerationScenario) {
  const full = s.full === true;
  const r = resolveWizardRemunerationElements(s.input, undefined, { tooltips: full });
  const nbMoisImpose = getNbMoisImpose(r.accDoc);
  const pdf = computePdfRemunerationBreakdown(s.input, nbMoisImpose ?? 12);
  const view: Record<string, unknown> = {
    active: r.active,
    scenario: r.scenario,
    baseSMH: r.baseSMH,
    accord: r.accDoc?.id ?? null,
    nbMoisImpose,
    details: r.details.map((d) => detailView(d, full)),
    agg12: aggView(r.details, r.baseSMH, 12),
    agg13: aggView(r.details, r.baseSMH, 13),
    assietteSmh: {
      total: pdf.totalAssietteSmhIndicatif,
      inclus: pdf.inclusSmhLabels,
      exclus: pdf.exclusSmhLabels,
    },
  };
  if (full) {
    view.tauxHoraireBase = resolveWizardTauxHoraireBase(s.input);
    view.hints = buildResultHintBlocks({
      scenario: r.scenario,
      groupe: r.active.groupe,
      classe: r.active.classe,
      anciennete: s.input.situation.anciennete,
      experiencePro: s.input.situation.experiencePro,
      accordActif: s.input.agreement.accordActif,
      agreement: r.accDoc,
      details: r.details,
    });
    view.hintsAssietteSmh = buildSmhAssietteHintBlocks(s.input, nbMoisImpose ?? 12);
    view.projection5ans = projectSalaryTotals(s.input, 5, 2);
  }
  return view;
}

type Recorded = { page: number; text: unknown }[];

/** jsPDF réel, avec enregistrement des textes et des tableaux dessinés. */
async function renderAnnexRecorded(data: Parameters<typeof renderArreteesAnnex>[2]) {
  const autoTable = await importPdfAutoTable();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFileId('00000000000000000000000000000000');
  const texts: Recorded = [];
  const tables: unknown[] = [];
  const originalText = doc.text.bind(doc);
  doc.text = ((text: unknown, ...rest: unknown[]) => {
    texts.push({ page: doc.getCurrentPageInfo().pageNumber, text });
    return (originalText as (...a: unknown[]) => unknown)(text, ...rest);
  }) as typeof doc.text;
  const cell = (c: unknown) =>
    c && typeof c === 'object' && 'content' in c ? (c as { content: unknown }).content : c;
  const recordingAutoTable = (d: object, options: Parameters<typeof autoTable>[1]) => {
    tables.push({
      head: (options.head ?? []).map((row) => (row as unknown[]).map(cell)),
      body: (options.body ?? []).map((row) => (row as unknown[]).map(cell)),
    });
    autoTable(d, options);
  };
  const result = renderArreteesAnnex(doc, recordingAutoTable, data);
  const bytes = doc.output();
  return {
    totalArretees: result.totalArretees,
    pages: doc.getNumberOfPages(),
    sha256: createHash('sha256').update(bytes, 'binary').digest('hex'),
    texts,
    tables,
  };
}

const INFOS = {
  nom: 'Camille Exemple',
  employeur: 'Entreprise Test SAS',
  lieu: 'Saverne',
  adresseSalarie: '1 rue des Essais',
  cpVilleSalarie: '67700 Saverne',
  representant: 'M. Directeur',
  fonction: 'DRH',
  adresseEmployeur: '2 avenue du Test',
  cpVilleEmployeur: '67000 Strasbourg',
};

export async function runArretees(s: ArreteesScenario) {
  const accDoc = resolveActiveAgreement(s.input.agreement);
  const nbMois = getNbMoisImpose(accDoc) ?? 12;
  const dateRupture = s.ruptureContrat
    ? resolveDateRupture(s.dateEmbauche, s.dateRupture ?? '')
    : null;
  const classeAvant = s.classeAvantChangement ?? null;
  const groupeAvant = classeAvant != null ? getGroupeForClasse(classeAvant) : null;
  const changementClassification =
    s.dateChangementClassification && classeAvant != null && groupeAvant
      ? { date: s.dateChangementClassification, groupe: groupeAvant, classe: classeAvant }
      : null;

  const periodes = buildMonthlyPeriods(s.dateEmbauche, dateRupture);
  enrichPeriodesSalaireDuMensuel(periodes, {
    wizardInput: s.input,
    dateEmbauche: s.dateEmbauche,
    nbMois,
    smhSeul: s.surSMHSeul,
    changementClassification,
    dateRupture,
  });
  const saisies = periodes.map((p, i) => ({ ...p, salaireVerse: s.saisie(i, p.salaireDu) }));

  const summary = buildArreteesSummaryFromPeriodes(saisies);
  const legal = summary
    ? buildArreteesLegalNotes({
        firstPeriodKey: summary.detailMois[0]?.periodKey,
        accordEcrit: s.accordEcrit === true,
        changementClassification: Boolean(s.dateChangementClassification),
        dateRupture,
      })
    : null;

  const breakdown = computePdfRemunerationBreakdown(s.input, nbMois);
  const annex = await renderAnnexRecorded({
    infos: INFOS,
    breakdown,
    nbMois,
    situation: {
      territoireId: s.input.situation.territoireId ?? null,
      pointTerritorial: s.input.situation.pointTerritorial,
      forfait: s.input.situation.forfait,
      tempsPartiel: s.input.situation.tempsPartiel,
      tauxActivite: s.input.situation.tauxActivite,
      experiencePro: s.input.situation.experiencePro,
    },
    arretees: {
      dateEmbauche: s.dateEmbauche,
      dateRupture,
      changementClassification,
      surSMHSeul: s.surSMHSeul,
      periodes: saisies,
    },
    agreementInputs: s.input.agreement.inputs,
  });

  const parAnnee = aggregateArreteesParAnneeFromPeriodeLabels(saisies);
  const { nom, ...reste } = INFOS;
  const wordHtml = buildMiseEnDemeureWordHtml(
    { nomPrenom: nom, ...reste },
    { detailsParAnnee: parAnnee.detailsParAnnee, totalArretees: parAnnee.totalArretees },
  );

  const analytics = buildPdfArrieresAnalyticsPayload(saisies, {
    totalArretees: annex.totalArretees,
    groupe: breakdown.active.groupe,
    classe: breakdown.active.classe,
    nbMois,
    accordNomCourt: accDoc ? (accDoc.nomCourt ?? accDoc.nom ?? null) : null,
  });

  return { periodes: saisies, summary, legal, annex, analytics, wordHtml };
}
