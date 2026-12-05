# Simulateur de classification et de rémunération — Métallurgie

Outil gratuit, anonyme et sans inscription pour les salariés de la métallurgie (convention
collective nationale, IDCC 3248, en vigueur depuis 2024). Il permet de :

- déterminer sa classification (groupe et classe) à partir des 6 critères de la convention ;
- calculer son salaire minimum et sa rémunération (primes, majorations, forfaits) ;
- comparer avec un accord d'entreprise ;
- vérifier mois par mois d'éventuels arriérés de salaire et produire une lettre de mise en demeure
  (Word) et une annexe de calcul (PDF).

## Utilisation

1. **Classification** : saisir son groupe et sa classe, ou les estimer en notant les 6 critères.
2. **Situation** : ancienneté, temps de travail, conditions de travail (nuit, dimanche, heures
   supplémentaires, astreintes…), zone du point territorial.
3. **Résultat** : salaire annuel et mensuel (sur 12 ou 13 mois), détail du calcul, évolution
   comparée à l'inflation, accord d'entreprise le cas échéant.
4. **Arriérés** (facultatif) : date d'embauche, salaires réellement perçus, calcul des écarts par
   année civile, export des documents et envoi au syndicat.

## Accords d'entreprise

Un accord d'entreprise peut améliorer la convention (prime d'ancienneté, primes, majorations,
13e mois). Il s'active par l'adresse : `?accord=kuhn` pour l'accord Kuhn. Pour en ajouter un :
[docs/ACCORDS.md](docs/ACCORDS.md).

## Intégration dans un site

```html
<iframe
  src="https://simulateur.cfdt-kuhn.fr/?accord=kuhn&iframe=true&bgcolor=%23ffffff"
  width="100%"
  height="800"
  style="border: 0"
></iframe>
```

| Paramètre           | Effet                                                                     |
| ------------------- | ------------------------------------------------------------------------- |
| `accord=<id>`       | applique un accord d'entreprise                                           |
| `bgcolor=<couleur>` | couleur de fond autour du simulateur ; écrire `#` en `%23` dans l'adresse |
| `iframe=true`       | mise en page sans marges (détectée automatiquement dans une iframe)       |

## Avertissement

Les résultats sont indicatifs et ne remplacent pas un conseil juridique. Vérifiez votre situation
avec votre syndicat ou un avocat avant toute démarche.

## Liens et contact

- Textes conventionnels : [UIMM](https://uimm.lafabriquedelavenir.fr/textes-conventionnels-metallurgie/)
- Point territorial : [code.travail.gouv.fr](https://code.travail.gouv.fr/contribution/3248-quand-le-salarie-a-t-il-droit-a-une-prime-danciennete-quel-est-son-montant)
- Bureau CFDT Kuhn (questions, accompagnement) : cfdt.kuhn@gmail.com
- Développement (anomalies, accords, contributions) : kuhn.syndic.dev@gmail.com

Développeurs : [CONTRIBUTING.md](CONTRIBUTING.md) et [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

Réalisé par la CFDT Kuhn — [cfdt-kuhn.fr](https://cfdt-kuhn.fr)
