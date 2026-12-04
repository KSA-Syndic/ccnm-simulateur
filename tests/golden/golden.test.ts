/**
 * Filet anti-régression : rejoue les scénarios et compare aux fichiers de `__golden__/`.
 * Un écart signale une régression, sauf correction de bug validée (régénérer avec `vitest -u`).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ARRETEES_SCENARIOS, REMUNERATION_SCENARIOS } from './scenarios';
import { runArretees, runRemuneration } from './run';

const json = (v: unknown) => `${JSON.stringify(v, null, 1)}\n`;

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 15, 10, 0, 0));
});

afterAll(() => {
  vi.useRealTimers();
});

describe('golden — rémunération', () => {
  it('scénarios représentatifs (détail, infobulles, hints, projection)', async () => {
    const out = Object.fromEntries(
      REMUNERATION_SCENARIOS.filter((s) => s.full).map((s) => [s.id, runRemuneration(s)]),
    );
    await expect(json(out)).toMatchFileSnapshot('./__golden__/remuneration-representatifs.json');
  });

  it('grille classes × ancienneté × temps partiel × accord (montants)', async () => {
    const out = Object.fromEntries(
      REMUNERATION_SCENARIOS.filter((s) => !s.full).map((s) => [s.id, runRemuneration(s)]),
    );
    await expect(json(out)).toMatchFileSnapshot('./__golden__/remuneration-grille.json');
  });
});

describe('golden — arriérés et exports', () => {
  for (const s of ARRETEES_SCENARIOS) {
    it(s.id, async () => {
      const { wordHtml, ...rest } = await runArretees(s);
      await expect(json(rest)).toMatchFileSnapshot(`./__golden__/arretees/${s.id}.json`);
      await expect(wordHtml).toMatchFileSnapshot(`./__golden__/arretees/${s.id}.lettre.html`);
    });
  }

  it("l'annexe PDF est déterministe (date figée)", async () => {
    const s = ARRETEES_SCENARIOS[2]!;
    const a = await runArretees(s);
    const b = await runArretees(s);
    expect(a.annex.sha256).toBe(b.annex.sha256);
  });
});
