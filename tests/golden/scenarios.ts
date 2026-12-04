/**
 * Scénarios du filet anti-régression : entrées figées, rejouées à chaque lot du refacto.
 * Les résultats sont comparés aux fichiers de `__golden__/` (aucun écart toléré hors correction validée).
 */
import { CONFIG } from '@/domain/config';
import { getGroupeForClasse, isCadre } from '@/domain/classification/engine';
import type { WizardRemunerationInput } from '@/domain/remuneration/compute';
import profils from '../fixtures/profils-remuneration.json';
import { wizardStoresInputFromFixtureState } from '../fixtures/fixtureState';

export type RemunerationScenario = {
  id: string;
  input: WizardRemunerationInput;
  /** Infobulles, hints et projection : seulement sur les scénarios représentatifs (taille des fichiers). */
  full?: boolean;
};

type SituationPatch = Partial<WizardRemunerationInput['situation']>;
type AgreementPatch = Partial<WizardRemunerationInput['agreement']>;

export function input(
  classe: number,
  situation: SituationPatch = {},
  agreement: AgreementPatch = {},
): WizardRemunerationInput {
  return {
    mode: 'manual',
    groupe: getGroupeForClasse(classe) ?? 'A',
    classe,
    scores: {},
    situation: {
      anciennete: 0,
      pointTerritorial: CONFIG.POINT_TERRITORIAL.valeurDefaut,
      tempsPartiel: false,
      tauxActivite: 100,
      forfait: '35h',
      experiencePro: 0,
      travailNuit: false,
      heuresNuit: 0,
      travailDimanche: false,
      heuresDimanche: 0,
      travailHeuresSup: false,
      heuresSup: 0,
      travailJoursSupForfait: false,
      joursSupForfait: 0,
      nationalPrimeOverrides: {},
      modalityState: {},
      ...situation,
    },
    agreement: { accordActif: false, activeAccordId: null, inputs: {}, ...agreement },
  };
}

export const KUHN: AgreementPatch = {
  accordActif: true,
  activeAccordId: 'kuhn',
  inputs: { primeVacances: true, travailEquipe: true, heuresEquipe: 151.67 },
};

const KUHN_TOUT: AgreementPatch = {
  accordActif: true,
  activeAccordId: 'kuhn',
  inputs: {
    travailEquipe: true,
    heuresEquipe: 151.67,
    primeVacances: true,
    majorationNuitPosteMatin: true,
    heuresMajorationNuitPosteMatin: 5,
  },
};

const TOUTES_MODALITES: SituationPatch = {
  modalityState: {
    majorationInterventionAstreinte: true,
    heuresInterventionAstreinte: 5,
    primePanierNuit: true,
    nbPaniersNuit: 5,
    primeHabillageDeshabillage: true,
    primeDeplacementProfessionnel: true,
    heuresDeplacementCompense: 5,
    primeInventionBrevetable: true,
    nombreInventionsBrevetablesAn: 5,
    primeAstreintePeriodeReposQuotidien: true,
    periodesAstreinteReposQuotidienMois: 5,
    primeAstreintePeriodeJourRepos: true,
    periodesAstreinteJourReposMois: 5,
  },
};

const CONDITIONS: SituationPatch = {
  travailNuit: true,
  heuresNuit: 12,
  travailDimanche: true,
  heuresDimanche: 7,
  travailHeuresSup: true,
  heuresSup: 14,
};

function profilScenarios(): RemunerationScenario[] {
  return (profils as { id: string; state: Record<string, unknown> }[]).map((p) => ({
    id: `profil:${p.id}`,
    input: wizardStoresInputFromFixtureState(p.state),
    full: true,
  }));
}

function representatifs(): RemunerationScenario[] {
  return [
    { id: 'rep:A1-defaut', input: input(1) },
    { id: 'rep:C5-anc7-conditions', input: input(5, { anciennete: 7, ...CONDITIONS }) },
    {
      id: 'rep:C5-anc7-conditions-kuhn',
      input: input(5, { anciennete: 7, ...CONDITIONS }, KUHN_TOUT),
    },
    {
      id: 'rep:B4-toutes-modalites',
      input: input(4, { anciennete: 5, experiencePro: 5, ...CONDITIONS, ...TOUTES_MODALITES }),
    },
    {
      id: 'rep:B4-toutes-modalites-kuhn-overrides',
      input: input(
        4,
        {
          anciennete: 5,
          experiencePro: 5,
          ...CONDITIONS,
          ...TOUTES_MODALITES,
          nationalPrimeOverrides: { primeEquipe: 0.86, majorationNuitPosteMatin: 0.15 },
        },
        KUHN_TOUT,
      ),
    },
    {
      id: 'rep:F11-debutant-jours',
      input: input(11, {
        experiencePro: 1,
        forfait: 'jours',
        travailJoursSupForfait: true,
        joursSupForfait: 4,
      }),
    },
    {
      id: 'rep:F12-debutant-heures-kuhn',
      input: input(
        12,
        { experiencePro: 3, forfait: 'heures', travailHeuresSup: true, heuresSup: 6 },
        KUHN,
      ),
    },
    {
      id: 'rep:I18-cadre-jours',
      input: input(18, { anciennete: 12, experiencePro: 20, forfait: 'jours' }),
    },
    {
      id: 'rep:D7-temps-partiel-55-kuhn',
      input: input(7, { anciennete: 4, tempsPartiel: true, tauxActivite: 55 }, KUHN),
    },
    { id: 'rep:E9-zone-ain', input: input(9, { anciennete: 6, territoireId: 'ain' }) },
    {
      id: 'rep:E9-point-libre',
      input: input(9, { anciennete: 6, territoireId: null, pointTerritorial: 5.42 }),
    },
    {
      id: 'rep:A2-estimation',
      input: {
        ...input(1),
        mode: 'estimation',
        scores: {
          complexite: 3,
          connaissances: 2,
          autonomie: 2,
          contribution: 1,
          encadrement: 1,
          communication: 2,
        },
      },
    },
  ].map((s) => ({ ...s, full: true }) as RemunerationScenario);
}

/** Grille large, montants seulement : classes × ancienneté × temps partiel × accord (+ forfaits cadres). */
function grille(): RemunerationScenario[] {
  const out: RemunerationScenario[] = [];
  for (let classe = 1; classe <= 18; classe++) {
    for (const anciennete of [0, 3, 10, 25]) {
      for (const tp of [100, 55]) {
        for (const kuhn of [false, true]) {
          const situation: SituationPatch = {
            anciennete,
            experiencePro: anciennete,
            ...(tp < 100 ? { tempsPartiel: true, tauxActivite: tp } : {}),
          };
          out.push({
            id: `grille:c${classe}-anc${anciennete}-tp${tp}${kuhn ? '-kuhn' : ''}`,
            input: input(classe, situation, kuhn ? KUHN : {}),
          });
        }
      }
    }
    if (isCadre(classe)) {
      for (const forfait of ['heures', 'jours'] as const) {
        for (const kuhn of [false, true]) {
          out.push({
            id: `grille:c${classe}-${forfait}${kuhn ? '-kuhn' : ''}`,
            input: input(classe, { forfait, anciennete: 4, experiencePro: 4 }, kuhn ? KUHN : {}),
          });
        }
      }
    }
  }
  return out;
}

export const REMUNERATION_SCENARIOS: RemunerationScenario[] = [
  ...profilScenarios(),
  ...representatifs(),
  ...grille(),
];

/** Arriérés : saisie de la frise puis export, comme à l'étape 4. */
export type ArreteesScenario = {
  id: string;
  input: WizardRemunerationInput;
  dateEmbauche: string;
  ruptureContrat?: boolean;
  dateRupture?: string;
  dateChangementClassification?: string;
  classeAvantChangement?: number | null;
  accordEcrit?: boolean;
  surSMHSeul: boolean;
  /** Salaire versé saisi pour le mois `i` (dû connu) ; `undefined` : mois non saisi. */
  saisie: (i: number, du: number) => number | undefined;
};

const sousPaye = (i: number, du: number) => (i % 5 === 3 ? undefined : du - 40 - (i % 3) * 25);
const mixte = (i: number, du: number) => (i % 4 === 0 ? du + 15 : du - 120);

export const ARRETEES_SCENARIOS: ArreteesScenario[] = [
  {
    id: 'A1-embauche-2024-03',
    input: input(1),
    dateEmbauche: '2024-03-15',
    surSMHSeul: true,
    saisie: sousPaye,
  },
  {
    id: 'avant-ccnm-2019',
    input: input(3, { anciennete: 7 }),
    dateEmbauche: '2019-09-02',
    surSMHSeul: true,
    saisie: mixte,
  },
  {
    id: 'kuhn-13-mois-complet',
    input: input(5, { anciennete: 3 }, KUHN),
    dateEmbauche: '2023-06-01',
    surSMHSeul: false,
    saisie: sousPaye,
  },
  {
    id: 'kuhn-smh-seul',
    input: input(5, { anciennete: 3 }, KUHN),
    dateEmbauche: '2023-06-01',
    surSMHSeul: true,
    saisie: mixte,
  },
  {
    id: 'changement-et-rupture',
    input: input(5, { anciennete: 2 }),
    dateEmbauche: '2024-02-12',
    dateChangementClassification: '2025-04-10',
    classeAvantChangement: 3,
    ruptureContrat: true,
    dateRupture: '2026-06-20',
    accordEcrit: true,
    surSMHSeul: true,
    saisie: sousPaye,
  },
  {
    id: 'cadre-debutant-jours',
    input: input(11, { experiencePro: 1, forfait: 'jours' }),
    dateEmbauche: '2025-01-06',
    surSMHSeul: true,
    saisie: sousPaye,
  },
  {
    id: 'temps-partiel-zone',
    input: input(7, { tempsPartiel: true, tauxActivite: 80, territoireId: 'aisne' }),
    dateEmbauche: '2024-10-01',
    surSMHSeul: true,
    saisie: mixte,
  },
  {
    id: 'aucune-saisie',
    input: input(2),
    dateEmbauche: '2025-05-20',
    surSMHSeul: true,
    saisie: () => undefined,
  },
  {
    id: 'rupture-invalide-ignoree',
    input: input(4, { anciennete: 1 }, KUHN),
    dateEmbauche: '2025-03-01',
    ruptureContrat: true,
    dateRupture: '2024-12-31',
    surSMHSeul: false,
    saisie: sousPaye,
  },
];
