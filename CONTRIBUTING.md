# Contribuer

## Installer et lancer

Node 22 ou plus.

```bash
npm install
npm run dev          # http://localhost:5173 (?accord=kuhn pour l'accord Kuhn)
```

## Scripts

| Commande                             | Rôle                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------- |
| `npm run check`                      | lint, typecheck, tests unitaires, build : à lancer avant un commit important |
| `npm run lint` / `npm run typecheck` | ESLint (règles de couches comprises) / vue-tsc sur src, tests et e2e         |
| `npm run test:run`                   | tests Vitest (`tests/`)                                                      |
| `npm run test:coverage`              | couverture                                                                   |
| `npm run e2e`                        | parcours Playwright (Chromium, serveur Vite lancé automatiquement)           |
| `npm run e2e:visual`                 | captures d'écran comparées aux références (en local)                         |
| `npm run build`                      | build de production dans `dist/`                                             |
| `npm run format`                     | Prettier                                                                     |

Le hook de pré-commit applique ESLint et Prettier aux fichiers modifiés.

## Tests

- `tests/` reproduit l'arborescence de `src/` ; helpers partagés dans `tests/helpers/`, profils de
  référence dans `tests/fixtures/`.
- `tests/golden/` : 346 scénarios de rémunération et 9 d'arriérés (frise, synthèse, annexe PDF,
  lettre) figés dans `__golden__/`, date et fuseau fixés. Après une modification voulue des
  résultats : `npx vitest run tests/golden -u`, puis relire l'écart dans `git diff`.
- `tests/accords/validite.test.ts` contrôle chaque accord de `src/accords/`.
- `e2e/visual/` : références par plateforme (`*-win32.png`) ; régénérer avec
  `npm run e2e:visual -- --update-snapshots` après un changement visuel voulu.

## Conventions

- Vocabulaire métier en français (voir `docs/GLOSSAIRE.md`), termes techniques en anglais.
- Montants : helpers de `domain/utils/rounding.ts` (décimal exact, arrondi au plafond), jamais
  `Math.round` sur un montant.
- Dates `AAAA-MM-JJ` lues avec `parseIsoLocal` (heure locale).
- Textes visibles : `domain/ui/labels.ts`, en termes métier (pas de justification technique).
- Fins de ligne LF (`.gitattributes`).

## Documentation

| Document                | Contenu                                                |
| ----------------------- | ------------------------------------------------------ |
| `docs/ARCHITECTURE.md`  | couches, moteur, état, styles                          |
| `docs/REGLES_METIER.md` | assiette SMH, arrondis, arriérés                       |
| `docs/ACCORDS.md`       | ajouter un accord d'entreprise                         |
| `docs/MAJ_DONNEES.md`   | mise à jour annuelle des valeurs (SMH, barèmes, point) |
| `docs/GLOSSAIRE.md`     | vocabulaire                                            |
| `PRD.md`                | exigences produit et critères d'acceptation            |

## Intégration continue et déploiement

- `.github/workflows/ci.yml` : lint, typecheck, build, tests unitaires, e2e (Node 22).
- `.github/workflows/deploy.yml` : publication GitHub Pages de `main` une fois la CI verte
  (Settings → Pages → Source : GitHub Actions). Build avec `VITE_BASE=/` (application à la
  racine) ; pour une URL `https://<org>.github.io/<dépôt>/`, utiliser `VITE_BASE=/<dépôt>/`.
- Build local de production : `VITE_BASE=/ npm run build` puis `npx vite preview --base /`.
  Des 404 sur les assets indiquent une base qui ne correspond pas à l'URL servie.
