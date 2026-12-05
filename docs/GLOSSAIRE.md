# Glossaire

Le code garde le vocabulaire de la convention et du droit du travail (français) ; les termes
techniques sont en anglais. Correspondance des principaux noms :

| Terme                      | Dans le code                         | Sens                                                                                                  |
| -------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| CCNM                       | `convention`                         | Convention collective nationale de la métallurgie (IDCC 3248), en vigueur depuis le 1er janvier 2024. |
| Classification             | `classification`, `groupe`, `classe` | Groupe (A à I) et classe (1 à 18), issus de 6 critères notés.                                         |
| SMH                        | `baseSMH`, `smh`                     | Salaire minimum hiérarchique annuel de la classe.                                                     |
| Assiette SMH               | `inclusDansSMH`, `smhConformity`     | Éléments qui comptent pour atteindre le SMH (voir REGLES_METIER).                                     |
| Sujétion                   | `SUJETION_SEMANTIC_IDS`              | Contrainte d'organisation compensée (nuit, équipe, dimanche…), hors assiette.                         |
| Point territorial          | `pointTerritorial`, `territoireId`   | Valeur servant à la prime d'ancienneté de branche, fixée par zone.                                    |
| Ancienneté                 | `anciennete`                         | Années dans l'entreprise.                                                                             |
| Expérience professionnelle | `experiencePro`                      | Années d'expérience totale (barème débutants des cadres).                                             |
| Forfait                    | `forfait` (`35h`, `heures`, `jours`) | Contrat en heures, forfait heures ou forfait jours (cadres).                                          |
| Modalité nationale         | `nationalModalityRegistry`           | Prime ou majoration « Autres » de la convention (astreinte, panier…).                                 |
| Accord d'entreprise        | `Agreement`, `src/accords/`          | Texte qui modifie primes, majorations ou ancienneté.                                                  |
| Prime d'accord             | `PrimeDef`                           | Prime déclarée par un accord.                                                                         |
| Élément                    | `ElementDef`, `ElementResult`        | Ligne de rémunération calculée (convention ou accord).                                                |
| Sémantique                 | `semanticId`                         | Nature d'un élément, qui permet de comparer convention et accord.                                     |
| Arriérés                   | `arretees`                           | Écart entre le salaire dû et le salaire versé, mois par mois.                                         |
| Frise                      | `periodes`, `buildFriseArretees`     | Mois couverts par le calcul des arriérés.                                                             |
| Dû                         | `salaireDu`                          | Salaire minimum dû pour un mois.                                                                      |
| Versé                      | `salaireVerse`, `salairesVerses`     | Salaire brut saisi pour un mois.                                                                      |
| 13e mois                   | `repartition13Mois`                  | Répartition du salaire annuel sur 13 versements.                                                      |
