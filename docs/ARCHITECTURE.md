# Architecture

Application Vue 3 + TypeScript (Vite, Pinia), sans serveur. Le calcul vit dans `src/domain`, en
TypeScript pur, testé sans navigateur.

## Couches

```
src/
├── main.ts          # application, Pinia, charte, accords
├── accords/         # un fichier par accord d'entreprise (chargés automatiquement)
├── domain/          # règles et calculs, TypeScript pur
├── infra/           # navigateur et services externes (inflation, statistiques, Chart.js, téléchargement)
├── stores/          # état Pinia (saisies) et valeurs dérivées
├── composables/     # logique Vue partagée
├── components/      # coque de l'application et composants génériques (ui/)
├── features/        # écrans par thème (wizard, résultats, arriérés, accords, PDF…)
└── utils/           # petits utilitaires d'interface
```

Règles vérifiées par ESLint (`eslint.config.js`) : `domain` n'importe ni Vue, ni Pinia, ni les
couches au-dessus ; `stores` et `composables` n'importent pas les composants ; `infra` n'importe
pas l'état.

## Domaine

| Dossier                               | Rôle                                                                                                                                                                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `classification/`                     | 6 critères → groupe et classe.                                                                                                                                                                                                             |
| `config/`                             | Valeurs de référence (SMH, barèmes, taux, point territorial par zone), constantes.                                                                                                                                                         |
| `remuneration/`                       | Moteur : `engine.ts` (formules, convention/accord), `compute.ts` (entrée du wizard → éléments résolus), `aggregate.ts` (totaux), `smh.ts`, `rates.ts`, `smhConformity.ts` (assiette), `overrides.ts` (taux saisis), `pointTerritorial.ts`. |
| `convention/`                         | Éléments de la convention : `catalog.ts` (ancienneté, équipe, majorations, forfaits), `nationalModalityRegistry.ts` (modalités « Autres »).                                                                                                |
| `agreements/`                         | Accords : `agreement.ts` (types, `defineAgreement`), `registry.ts`, `elementDefs.ts` (accord → éléments), `primeUiDefaults.ts`.                                                                                                            |
| `arretees/`                           | Frise (`timeline.ts`), dû mensuel (`salaireDuMensuel.ts`), synthèse par année.                                                                                                                                                             |
| `situation/`                          | Règles liant les saisies (forfait, statut, expérience).                                                                                                                                                                                    |
| `pdf/`, `word/`                       | Annexe PDF (jsPDF) et lettre de mise en demeure (HTML Office).                                                                                                                                                                             |
| `tooltip/`, `hints/`, `legal/`, `ui/` | Textes affichés : infobulles, conseils, mentions juridiques, libellés.                                                                                                                                                                     |
| `evolution/`                          | Projection salaire / inflation.                                                                                                                                                                                                            |
| `utils/`                              | Arrondis exacts, dates, formats.                                                                                                                                                                                                           |

### Le moteur

Chaque élément de rémunération est un `ElementDef` (`domain/types`) : une formule (`computeMode`),
une condition d'activation, une sémantique (`semanticId`) et son inclusion dans l'assiette SMH.
`resolveBySubstitution` calcule les éléments de la convention et de l'accord et retient, par
sémantique, le plus favorable (ou celui de l'accord s'il remplace la convention). Les montants
sont calculés en décimal exact et arrondis une seule fois, au plafond (`utils/rounding.ts`).
Règles : `docs/REGLES_METIER.md`.

## État et flux

1. `main.ts` charge la charte, Pinia (persistance en `sessionStorage`) et les accords ;
   `useAgreementStore().bootstrapFromUrl()` lit `?accord=`.
2. Étapes 1 et 2 : stores `wizard` et `situation` ; règles de cohérence par `useSituationRules`.
3. `stores/remuneration.ts` assemble l'entrée du moteur ; l'étape 3 calcule le résultat quand elle
   est affichée (toutes les étapes restent montées).
4. Étape 4 (chargée à la demande) : le store `arretees` garde les saisies (dates, options, salaires
   versés par mois) ; la frise et la synthèse sont des getters, la frise n'étant recalculée que sur
   l'étape 4 et quand ses paramètres changent.
5. Export : `usePdfGeneration` (annexe), `useWordGeneration` (lettre), statistiques anonymes
   (`infra/analytics.ts`, avec consentement).

## Styles

Charte commune `@ksa-syndic/charte` : polices et variables `--charte-*` chargées dans `main.ts`.
`assets/styles/main.css` ne contient que les styles partagés ; chaque composant porte ses styles
(`<style scoped>`, `:deep()` pour le HTML injecté). Couleurs des graphiques et du PDF :
`COULEURS_GRAPHIQUE` (`infra/adapters/chartjs.ts`) et `PDF_COULEURS` (`domain/pdf/jsPdfHelpers.ts`).

## Tests

Voir `CONTRIBUTING.md`. Le filet anti-régression (`tests/golden`, `e2e/visual`) fige les montants,
les documents et le rendu : tout écart doit être compris et validé.
