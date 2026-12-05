import { getMois13eVersement, type Agreement } from '../agreements/agreement';
import { getAccordDefsForRemuneration } from '../agreements/elementDefs';
import {
  annualTotalFromResolved,
  prepareWizardCompute,
  resolvePreparedRemunerationElements,
  type WizardComputeOverrides,
  type WizardRemunerationInput,
  type WizardRemunerationResolved,
} from '../remuneration/compute';
import { computeElement } from '../remuneration/engine';
import { computeSmhAssietteVerif } from '../remuneration/smhConformity';
import type { ComputeContext, ElementDef, ElementResult } from '../types';
import { computeSalaireProrataPeriode, parseIsoLocal } from '../utils/date';
import { produit, quotient, roundToEuro, somme } from '../utils/rounding';

export interface SalaireMensuelDuCalcule {
  salaireMensuelDu: number;
  /** Part mensuelle hors primes à mois fixe (répartition 12 ou 13 mois). */
  mensuelDuBase: number;
  primesVerseesCeMois: number;
  primesVerseesLabels: string[];
  estMois13eMois: boolean;
}

/** Ancienneté en années complètes à la date du mois (depuis l'embauche). */
function ancienneteAnneesPourMois(dateMois: Date, dateEmbauche: Date): number {
  const avantAnniversaire =
    dateMois.getMonth() < dateEmbauche.getMonth() ||
    (dateMois.getMonth() === dateEmbauche.getMonth() &&
      dateMois.getDate() < dateEmbauche.getDate());
  const annees = dateMois.getFullYear() - dateEmbauche.getFullYear() - (avantAnniversaire ? 1 : 0);
  return Math.max(0, annees);
}

/** Surcharges moteur d'un mois d'arriérés : grille de l'année, point à date, ancienneté à date. */
function overridesPourMois(dateMois: Date, dateEmbauche: Date): WizardComputeOverrides {
  return {
    referenceYear: dateMois.getFullYear(),
    referenceDate: dateMois,
    anciennete: ancienneteAnneesPourMois(dateMois, dateEmbauche),
  };
}

/** Dû annuel : assiette SMH seule, ou rémunération annuelle complète. */
function salaireAnnuelDu(resolved: WizardRemunerationResolved, smhSeul: boolean): number {
  return smhSeul
    ? computeSmhAssietteVerif(resolved.baseSMH, resolved.details)
    : annualTotalFromResolved(resolved);
}

/** Primes forfaitaires d'accord versées (montant > 0), toutes ou d'un mois donné. */
function primesForfaitairesVersees(
  defs: readonly ElementDef[],
  ctx: ComputeContext,
  options: { smhOnly: boolean; mois?: number },
): ElementResult[] {
  return (
    defs
      .filter((d) => options.mois === undefined || (d.moisVersement ?? 0) === options.mois)
      .map((d) => computeElement(d, ctx))
      // Inclusion lue sur le résultat : la règle d'assiette (sujétions exclues) y est appliquée.
      .filter((r) => r.amount > 0 && (!options.smhOnly || r.inclusDansSMH === true))
  );
}

const total = (results: ElementResult[]) => somme(results.map((r) => r.amount));

/**
 * Répartition mensuelle du dû annuel : primes à mois fixe versées leur mois, reste réparti
 * sur 12 mois, ou sur 13 avec double mensualité le mois du 13e mois si l'accord le prévoit.
 */
function repartirDuAnnuel(params: {
  salaireAnnuelDu: number;
  ctx: ComputeContext;
  accordDefs: readonly ElementDef[];
  agreement: Agreement | null;
  smhSeul: boolean;
  month: number;
  nbMois: number;
}) {
  const { ctx, accordDefs, agreement, month } = params;
  const smhOnly = params.smhSeul;
  const estMois13eMois = month === getMois13eVersement(agreement);
  const repartition13 = !!(agreement?.repartition13Mois?.actif && params.nbMois === 13);

  const primesFixesAnnuel = agreement
    ? total(primesForfaitairesVersees(accordDefs, ctx, { smhOnly }))
    : 0;
  const baseAnnuelle = somme([params.salaireAnnuelDu, -primesFixesAnnuel]);
  const mensuelDuBase = repartition13
    ? roundToEuro(quotient(estMois13eMois ? produit(baseAnnuelle, 2) : baseAnnuelle, 13))
    : roundToEuro(quotient(baseAnnuelle, 12));

  if (!agreement || !(month >= 1 && month <= 12)) {
    return { mensuelDuBase, primesVerseesCeMois: 0, primesVerseesLabels: [] };
  }
  const versees = primesForfaitairesVersees(accordDefs, ctx, { smhOnly, mois: month });
  return {
    mensuelDuBase,
    primesVerseesCeMois: total(versees),
    primesVerseesLabels: versees.map((r) => r.label.replace(/\s*\(.*$/, '').trim()).filter(Boolean),
  };
}

/** Dû mensuel d'un mois de la frise des arriérés (courbe, détail, export). */
export function calculateSalaireMensuelDuPourPeriode(
  input: WizardRemunerationInput,
  params: {
    periodKey: string;
    dateEmbauche: string;
    nbMois: number;
    smhSeul: boolean;
    /** Date de rupture du contrat (`YYYY-MM-DD`) : le mois de rupture est proratisé. */
    dateRupture?: string | null;
  },
): SalaireMensuelDuCalcule {
  const [yStr, mStr] = params.periodKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const dateMois = new Date(year, month - 1, 1);
  const emb = parseIsoLocal(params.dateEmbauche) ?? dateMois;

  const prepared = prepareWizardCompute(input, overridesPourMois(dateMois, emb));
  const { ctx, accDoc: agreement } = prepared;
  const accordDefs = agreement
    ? getAccordDefsForRemuneration(agreement).filter((d) => d.valueKind === 'montant')
    : [];

  const repartition = repartirDuAnnuel({
    salaireAnnuelDu: salaireAnnuelDu(
      resolvePreparedRemunerationElements(input, prepared, { tooltips: false }),
      params.smhSeul,
    ),
    ctx,
    accordDefs,
    agreement,
    smhSeul: params.smhSeul,
    month,
    nbMois: params.nbMois,
  });

  let salaireMensuelDu = roundToEuro(
    somme([repartition.mensuelDuBase, repartition.primesVerseesCeMois]),
  );
  const memeMois = (d: Date) => d.getFullYear() === year && d.getMonth() === month - 1;
  const estPremierMois = memeMois(emb);
  const rupture = parseIsoLocal(params.dateRupture);
  const estMoisRupture = rupture != null && memeMois(rupture);
  if (estPremierMois || estMoisRupture) {
    const debut = estPremierMois ? emb : dateMois;
    const fin = estMoisRupture ? rupture : new Date(year, month, 0);
    salaireMensuelDu = computeSalaireProrataPeriode(salaireMensuelDu, debut, fin);
  }

  return {
    salaireMensuelDu: roundToEuro(salaireMensuelDu),
    ...repartition,
    estMois13eMois:
      params.nbMois === 13 &&
      month === getMois13eVersement(agreement) &&
      !!agreement?.repartition13Mois?.actif,
  };
}
