/**
 * Filet anti-régression visuel : captures et texte visible des écrans clés, date figée et réseau
 * externe coupé (inflation, statistiques). Lancé à la demande : `npm run e2e:visual`.
 * Les captures dépendent du rendu de la machine : baselines générées et comparées en local.
 */
import { test, expect, type Page } from '@playwright/test';
import { goToStep1b, goToStep2, goToStep3, goToStep4 } from '../wizard-helpers';

const VIEWPORTS = [
  { name: 'bureau', width: 1280, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

async function preparer(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.clock.setFixedTime(new Date('2026-11-15T10:00:00'));
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  );
}

async function capture(page: Page, nom: string) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(`${nom}.png`, { fullPage: true, animations: 'disabled' });
}

/** Fenêtre modale seule : sa place à l'écran dépend du défilement en cours. */
async function captureModale(page: Page, nom: string) {
  await page.evaluate(() => document.fonts.ready);
  // Tolérance de quelques pixels : anneau de focus du premier champ, rendu variable.
  await expect(page.locator('dialog[open]')).toHaveScreenshot(`${nom}.png`, {
    animations: 'disabled',
    maxDiffPixels: 50,
  });
}

async function texteVisible(page: Page, selecteur: string, nom: string) {
  const texte = await page.locator(selecteur).innerText();
  expect(texte).toMatchSnapshot(`${nom}.txt`);
}

async function saisirArreteesEtCalculer(page: Page) {
  await page.locator('#date-embauche-arretees').fill('2024-01-01');
  await page.locator('#date-embauche-arretees').blur();
  await page.locator('#salary-curve-container canvas').waitFor({ state: 'visible' });
  const saisie = page.locator('#floating-input-block');
  await saisie.waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await saisie.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: /Saisie groupée des salaires/i }).click();
  const dialog = page.getByRole('dialog', { name: /Saisir les salaires versés/i });
  const rows = dialog.locator('.salary-modal-row input.book-input');
  const n = await rows.count();
  for (let i = 0; i < n; i++) await rows.nth(i).fill(String(1900 + (i % 4) * 35));
  await dialog.getByRole('button', { name: /^Enregistrer$/ }).click();
  await page
    .getByRole('button', { name: /Calculer les arriérés/i })
    .first()
    .click();
  await page.locator('.arretees-results-anchor').waitFor({ state: 'visible' });
}

for (const vp of VIEWPORTS) {
  test.describe(`visuel — ${vp.name}`, () => {
    test.beforeEach(async ({ page }) => preparer(page, vp.width, vp.height));

    test('étape 1a', async ({ page }) => {
      await page.goto('/');
      await capture(page, `${vp.name}-1a`);
    });

    test('étape 1b', async ({ page }) => {
      await goToStep1b(page, 'C', '5');
      await capture(page, `${vp.name}-1b`);
    });

    test('étape 1c', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: /Non, je veux l'estimer/i }).click();
      await page.waitForSelector('.roulette-item');
      await capture(page, `${vp.name}-1c`);
    });

    test('étape 2', async ({ page }) => {
      await goToStep2(page, 'C', '5');
      await capture(page, `${vp.name}-2`);
    });

    test('étape 2 — Kuhn', async ({ page }) => {
      await goToStep2(page, 'C', '5', '/?accord=kuhn');
      await capture(page, `${vp.name}-2-kuhn`);
    });

    test('étape 2 — conditions de travail dépliées (Kuhn)', async ({ page }) => {
      await goToStep2(page, 'C', '5', '/?accord=kuhn');
      await page.locator('#conditions-travail > summary').click();
      await page.locator('#conditions-autres-modalites > summary').click();
      await capture(page, `${vp.name}-2-conditions`);
    });

    test('étape 3 — évolution dépliée', async ({ page }) => {
      await goToStep3(page, 'C', '5');
      await page.locator('#evolution-details-summary').click();
      await page.locator('.evolution-panel canvas').waitFor({ state: 'visible' });
      await page.waitForTimeout(1500);
      await capture(page, `${vp.name}-3-evolution`);
    });

    test('étape 4 — saisie groupée et export', async ({ page }) => {
      await goToStep4(page, 'C', '5', '/?accord=kuhn');
      await page.locator('#arretees-options-title').click();
      await capture(page, `${vp.name}-4-options`);
      await saisirArreteesEtCalculer(page);
      await page.getByRole('button', { name: /Saisie groupée des salaires/i }).click();
      await captureModale(page, `${vp.name}-4-modale-salaires`);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /Générer mon rapport d'arriérés/i }).click();
      await captureModale(page, `${vp.name}-4-modale-export`);
    });

    test('étape 3', async ({ page }) => {
      await goToStep3(page, 'C', '5');
      await capture(page, `${vp.name}-3`);
      await texteVisible(page, 'section[aria-label="Étape 3 — Résultat"]', `${vp.name}-3`);
    });

    test('étape 3 — Kuhn, cadre', async ({ page }) => {
      await goToStep3(page, 'F', '12', '/?accord=kuhn');
      await capture(page, `${vp.name}-3-kuhn-cadre`);
      await texteVisible(
        page,
        'section[aria-label="Étape 3 — Résultat"]',
        `${vp.name}-3-kuhn-cadre`,
      );
    });

    test('étape 4 — saisie flottante', async ({ page }) => {
      await goToStep4(page, 'C', '5');
      await page.locator('#date-embauche-arretees').fill('2024-01-01');
      await page.locator('#date-embauche-arretees').blur();
      await expect(page.locator('#floating-input-block')).toBeVisible();
      await capture(page, `${vp.name}-4-saisie`);
    });

    test('étape 4 — synthèse', async ({ page }) => {
      await goToStep4(page, 'C', '5', '/?accord=kuhn');
      await saisirArreteesEtCalculer(page);
      await capture(page, `${vp.name}-4-synthese`);
      await texteVisible(page, 'section[aria-label="Étape 4 — Arriérés"]', `${vp.name}-4-synthese`);
    });
  });
}
