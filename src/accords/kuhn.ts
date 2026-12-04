import { defineAgreement } from '@/domain/agreements/agreement';
import { SEMANTIC_ID } from '@/domain/types';

export default defineAgreement({
  id: 'kuhn',
  nom: 'Kuhn (UES KUHN SAS/KUHN MGM SAS)',
  nomCourt: 'Kuhn',
  url: 'https://www.maitredata.com/app/accords-entreprise/kuhn-sas/300633',
  dateEffet: '2024-01-01',
  dateSignature: '2024-03-06',

  // Prime d'entreprise, distincte de la prime de branche (art. 142) : dans l'assiette SMH.
  anciennete: {
    seuil: 2,
    plafond: 25,
    tousStatuts: true,
    inclusDansSMH: true,
    barème: {
      2: 0.02,
      3: 0.03,
      4: 0.04,
      5: 0.05,
      6: 0.06,
      7: 0.07,
      8: 0.08,
      9: 0.09,
      10: 0.1,
      11: 0.11,
      12: 0.12,
      13: 0.13,
      14: 0.14,
      15: 0.15,
      25: 0.16,
    },
  },

  majorations: {
    nuit: { posteNuit: 0.2 },
    dimanche: 0.5,
    heuresSupplementaires: { majoration25: 0.25, majoration50: 0.5 },
  },

  primes: [
    {
      id: 'primeEquipe',
      semanticId: SEMANTIC_ID.PRIME_EQUIPE,
      label: "Prime d'équipe",
      valueType: 'horaire',
      valeurAccord: 0.86,
      unit: '€/h',
      stateKeyActif: 'travailEquipe',
      stateKeyHeures: 'heuresEquipe',
      autoHeures: true,
      prorataActivite: true,
      remplaceConvention: true,
      inclusDansSMH: false,
      conditionAnciennete: { type: 'aucune', description: 'Aucune' },
      tooltip:
        'Horaire avec pause 20 min, durée effective ≥ 6 h/poste, horaire collectif posté (équipes successives). Base de calcul : 151,67 h/mois (35 h/semaine).',
    },
    {
      id: 'primeVacances',
      semanticId: SEMANTIC_ID.PRIME_VACANCES,
      label: 'Prime de vacances',
      valueType: 'montant',
      valeurAccord: 525,
      unit: '€',
      stateKeyActif: 'primeVacances',
      defaultActif: true,
      inclusDansSMH: true,
      moisVersement: 7,
      conditionAnciennete: { type: 'annees_revolues', annees: 1, description: '1 an au 1er juin' },
      tooltip:
        'Contrat ≥ 50 % temps légal. Non versée si contrat suspendu sur toute la période de référence (1er juin N-1 au 31 mai N).',
    },
    {
      id: 'majorationNuitPosteMatin',
      label: 'Majoration heures de nuit (poste matin/AM)',
      valueType: 'majorationHoraire',
      valeurAccord: 0.15,
      unit: '%',
      stateKeyActif: 'majorationNuitPosteMatin',
      stateKeyHeures: 'heuresMajorationNuitPosteMatin',
      defaultHeures: 0,
      inclusDansSMH: false,
      conditionAnciennete: { type: 'aucune', description: 'Aucune' },
      tooltip:
        'Poste matin ou après-midi débordant sur la plage 20h-6h (moins de 2h dans cette plage). +15 % du taux horaire. Ne pas cumuler avec « Travail de nuit » (+20 %).',
    },
  ],

  repartition13Mois: { actif: true, moisVersement: 11 },

  labels: {
    description:
      "Accord d'entreprise censé améliorer la convention : prime d'ancienneté dès 2 ans (au lieu de 3), prime vacances, prime équipe, 13e mois et majorations (nuit, dimanche).",
  },

  syndicatNom: 'CFDT Kuhn Saverne',
  syndicatEmail: 'cfdt.kuhn@gmail.com',

  documentation: {
    entreprise: 'UES KUHN SAS/KUHN MGM SAS',
    version: '1.0',
    territoire: 'Bas-Rhin (67)',
    articlesSubstitues: ['142', '143', '144', '145', '146', '153-1'],
    ancienneteAssiette: 'Rémunération de base brute (le simulateur applique le barème au SMH).',
    nuit: { plage: '20h-6h', heuresMinimalesPosteNuit: 2 },
    contingentHeuresSup: 370,
    treiziemeMois: 'Répartition du SMH annuel sur 13 mois, pas un supplément.',
    congesSupplementaires: {
      nonCadres: [
        { anciennete: 5, jours: 1 },
        { anciennete: 14, jours: 2 },
        { anciennete: 19, jours: 3 },
      ],
      cadres: [
        { age: 30, anciennete: 1, jours: 2 },
        { age: 35, anciennete: 2, jours: 3 },
      ],
    },
    articles: {
      primeVacances: 'Accord Kuhn Art. 2.5 — 1 an révolu au 1er juin de l’année',
      primeAnciennete: 'Accord Kuhn Art. 2.1 — 2 ans révolus, mois suivant l’anniversaire',
      treiziemeMois: 'CCNM Art. 139 — garantie SMH, proratisé, versement selon usage',
      primeEquipe: 'Accord Kuhn Art. 2.2 — dès le premier poste effectué',
      majorationNuitPosteMatin:
        'Accord Kuhn Art. 2 (majorations nuit) — heures 20h-6h hors poste de nuit (< 2 h), +15 %',
    },
  },
});
