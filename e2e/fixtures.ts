/**
 * Données de référence des tests e2e : profils de rémunération et accords enregistrés.
 * Playwright ne passe pas par Vite (pas d'`import.meta.glob`) : les accords sont listés ici.
 */
import { readFileSync } from 'node:fs';
import kuhn from '../src/accords/kuhn';
import { registerAgreement } from '../src/domain/agreements/registry';

registerAgreement(kuhn);

export const profils: { id: string; state: Record<string, unknown> }[] = JSON.parse(
  readFileSync(new URL('../tests/fixtures/profils-remuneration.json', import.meta.url), 'utf8'),
);
