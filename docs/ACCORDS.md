# Ajouter un accord d'entreprise

Un accord = un fichier `src/accords/<id>.ts`. Il est chargé automatiquement au démarrage :
rien à déclarer ailleurs. Exemple complet : `src/accords/kuhn.ts`.

## Sans être développeur

Envoyez au bureau de développement (kuhn.syndic.dev@gmail.com) :

- le texte intégral de l'accord (PDF ou lien Légifrance) et sa date d'effet ;
- les articles qui modifient la rémunération : prime d'ancienneté, primes (équipe, vacances…),
  majorations (nuit, dimanche, heures supplémentaires), 13e mois ;
- pour chaque prime, si elle rémunère le travail ou compense une contrainte (voir « Assiette SMH »).

Le fichier peut aussi être préparé avec une IA : prompt en annexe.

## Le fichier

```ts
import { defineAgreement } from '@/domain/agreements/agreement';
import { SEMANTIC_ID } from '@/domain/types';

export default defineAgreement({
  id: 'mon-accord', // utilisé dans l'URL : ?accord=mon-accord
  nom: 'Accord Mon Entreprise SAS',
  nomCourt: 'Mon Entreprise',
  url: 'https://…/texte-de-l-accord.pdf',
  dateEffet: '2024-01-01',

  anciennete: { seuil: 2, plafond: 25, tousStatuts: true, barème: { 2: 0.02, 3: 0.03 } },
  majorations: { nuit: { posteNuit: 0.2 }, dimanche: 0.5 },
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
      remplaceConvention: true,
      inclusDansSMH: false,
    },
  ],
  repartition13Mois: { actif: true, moisVersement: 11 },
  labels: { description: 'Ce que l’accord améliore, en une phrase.' },
  documentation: { articlesSubstitues: ['142', '143'] },
});
```

Le type `Agreement` (`src/domain/agreements/agreement.ts`) documente chaque champ ; l'éditeur
les propose et signale les erreurs. Ne déclarer que ce qui **diffère** de la convention : ce qui est
identique à la CCNM n'a pas à être recopié.

| Bloc                                            | Effet sur le calcul                                                                                                                |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `anciennete`                                    | Prime d'ancienneté de l'accord : barème années → taux du SMH annuel, comparée à celle de la branche (la plus favorable l'emporte). |
| `majorations`                                   | Taux de nuit, dimanche, heures sup. comparés à ceux de la convention.                                                              |
| `primes`                                        | Primes propres à l'accord (voir ci-dessous).                                                                                       |
| `repartition13Mois`                             | Impose 12 ou 13 mois et le mois de versement du 13e.                                                                               |
| `labels`, `url`, `syndicatNom`, `syndicatEmail` | Textes de l'en-tête, du PDF et de l'envoi au syndicat.                                                                             |
| `documentation`                                 | Aucun : texte de l'accord conservé pour la relecture (congés, plages horaires, contingent…).                                       |

### Primes

| `valueType`         | `valeurAccord`     | Calcul                                                                           |
| ------------------- | ------------------ | -------------------------------------------------------------------------------- |
| `horaire`           | €/h                | valeur × heures du mois (`stateKeyHeures`, ou durée légale si `autoHeures`) × 12 |
| `montant`           | € par an           | montant annuel, versé le mois `moisVersement`                                    |
| `majorationHoraire` | taux (0,15 = 15 %) | taux × taux horaire de base × heures du mois × 12                                |

- `stateKeyActif` : case du formulaire qui active la prime ; `defaultActif` la coche d'office.
- `semanticId` : une valeur de `SEMANTIC_ID` compare la prime à la prime nationale de même nature.
  Par défaut, la prime est indépendante (sémantique = son `id`).
- `remplaceConvention: true` : la prime remplace la prime nationale au lieu de lui être comparée.
- `conditionAnciennete: { type: 'annees_revolues', annees: 1 }` : prime forfaitaire due après
  1 an d'ancienneté.

### Assiette SMH (`inclusDansSMH`)

- `true` : rémunération du travail (ex. prime de vacances). La prime compte pour atteindre le
  minimum conventionnel, elle est toujours versée (pas de case) et ne s'ajoute pas au total.
- `false` : sujétion ou indemnité (équipe, nuit, panier…). La prime s'ajoute au minimum. Les
  sujétions sont exclues de l'assiette même si l'accord les déclare `true`.
- Prime d'ancienneté de l'accord : incluse par défaut ; `inclusDansSMH: false` ou
  `'ifSuperiorToConvention'` sur `anciennete` pour un autre choix.

Règles et sources : `docs/REGLES_METIER.md`.

## Vérifier

1. `npm run test:run` : `tests/accords/validite.test.ts` contrôle chaque accord (identifiants,
   clés de saisie sans collision, mois, barème entre le seuil et le plafond).
2. `npm run dev` puis `http://localhost:5173/?accord=mon-accord` : comparer quelques cas au texte.
3. Ajouter un profil dans `tests/fixtures/profils-remuneration.json` si l'accord introduit un cas
   nouveau, puis régénérer les références (`npx vitest run tests/golden -u`) et relire l'écart.

## Annexe : prompt pour une IA

Coller le prompt, puis le texte de l'accord à la fin.

```
Tu modélises un accord d'entreprise de la métallurgie (CCNM, IDCC 3248) pour un simulateur
de rémunération en TypeScript.

Produis UNIQUEMENT le contenu du fichier src/accords/<id>.ts :
- import { defineAgreement } from '@/domain/agreements/agreement';
- import { SEMANTIC_ID } from '@/domain/types'; (si une prime correspond à une prime nationale)
- export default defineAgreement({ ... });

Règles :
- id en kebab-case ; taux en décimal (20 % → 0.2) ; dates AAAA-MM-JJ.
- Ne modéliser que les écarts à la convention ; tout le reste du texte utile à la relecture
  (congés, plages horaires, contingent, articles substitués) va dans `documentation`.
- primes[] : id, label, valueType ('horaire' | 'montant' | 'majorationHoraire'), valeurAccord,
  unit, stateKeyActif, et selon le cas stateKeyHeures, autoHeures, defaultHeures,
  prorataActivite, moisVersement (déduit du texte), conditionAnciennete, remplaceConvention,
  semanticId (SEMANTIC_ID.PRIME_EQUIPE, PRIME_VACANCES, PRIME_PANIER_NUIT…), tooltip.
- inclusDansSMH : true pour la rémunération du travail, false pour les sujétions (nuit, équipe,
  dimanche, astreinte) et les indemnités de frais ; justifier en commentaire les cas ambigus.
- anciennete : seuil, plafond, tousStatuts, barème { années: taux }.
- majorations : nuit.posteNuit, dimanche, heuresSupplementaires { majoration25, majoration50 }.
- repartition13Mois : { actif, moisVersement } si l'accord prévoit un 13e mois.

TEXTE DE L'ACCORD :
<coller ici>
```
