# Règles métier du simulateur

Règles appliquées par le calcul, avec leurs sources. Interprétation indicative : chaque dossier
dépend du texte applicable et des faits.

## Assiette du salaire minimum hiérarchique (SMH)

La CCNM (notamment art. 140) distingue la **rémunération du travail** (contrepartie de l'activité,
de la compétence ou de résultats intégrés au salaire) des **sujétions** liées à l'organisation du
travail (nuit, équipes successives, dimanche ou jours fériés, astreinte hors temps de travail
effectif…) et des **indemnités** assimilées à des frais (panier, déplacement…).

Chaque élément de rémunération porte `inclusDansSMH` :

- `true` : pris en compte pour vérifier que le minimum est atteint (assiette de comparaison,
  sous-lignes « dont… », mode « minimum conventionnel seul » des arriérés) ;
- `false` : versé en plus du minimum.

**Inclus** : base SMH (barème débutants pour les cadres F11/F12 sous le seuil d'expérience),
majorations des forfaits cadres, 13e mois (simple répartition), primes d'accord déclarées
`inclusDansSMH: true` (ex. prime de vacances).

**Exclus** : prime d'ancienneté de branche, majorations nuit, dimanche et heures sup., prime
d'équipe, habillage, astreintes, paniers, déplacements. Les sujétions restent exclues même si un
accord les déclare incluses (`smhConformity.ts`).

**Prime d'ancienneté** (TJ Paris, 2 déc. 2025, RG 25/08553, 1re instance) : seule la prime de
branche (CCNM art. 142) est exclue de l'assiette ; une prime d'ancienneté redéfinie par un accord
d'entreprise y est incluse, sauf déclaration contraire de l'accord (`anciennete.inclusDansSMH`).
Le même jugement exclut les sujétions, qui ne peuvent servir à absorber le SMH.

## Convention et accord : le plus favorable

Pour une même nature de prime (`semanticId`), le montant le plus favorable entre convention et
accord est retenu (principe de faveur, Code du travail L. 2254-2), sauf si l'accord déclare que sa
prime remplace celle de la convention (`remplaceConvention`). Avec
`inclusDansSMH: 'ifSuperiorToConvention'`, une prime d'accord n'entre dans l'assiette que si elle
dépasse la prime conventionnelle.

## Calculs et arrondis

- Montants calculés en décimal exact (decimal.js), **un seul arrondi, au plafond** (en faveur du
  salarié) : centime pour les montants annuels, euro pour le dû mensuel des arriérés.
- Montant mensuel → annuel : × 12 avant l'arrondi (`annualFromMonthly`).
- Taux horaire de base : SMH annuel ÷ 12 ÷ durée légale mensuelle (151,67 h), base de toutes les
  majorations horaires.
- Temps partiel : SMH et quantités horaires proratisés au taux d'activité.

## Arriérés

- Frise mensuelle de l'embauche (au plus tôt le 1er janvier 2024, entrée en vigueur de la CCNM)
  au mois courant, ou au mois de rupture du contrat.
- Ancienneté de chaque mois en années révolues à la date anniversaire ; grille SMH et valeur du
  point en vigueur à la date du mois.
- Changement de classification : classification antérieure avant la date d'effet, mois du
  changement au prorata des jours ouvrés.
- Mois d'embauche et de rupture proratisés en jours ouvrés.
- Répartition 13 mois : double mensualité le mois du 13e ; primes à mois fixe versées leur mois.
- Comparaison et totaux par année civile ; prescription de 3 ans (Code du travail L. 3245-1),
  avant la rupture si le contrat est rompu.

## Valeurs de référence

SMH, barèmes, point territorial et taux : `src/domain/config/`, mis à jour selon
`docs/MAJ_DONNEES.md`.
