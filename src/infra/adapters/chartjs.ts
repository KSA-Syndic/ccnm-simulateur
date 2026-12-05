import { get, parseColor } from '@ksa-syndic/charte';
import type { ChartConfiguration, Chart as ChartType } from 'chart.js';

let chartModule: typeof import('chart.js') | null = null;

async function getChartJs() {
  if (!chartModule) {
    chartModule = await import('chart.js');
    const {
      Chart,
      CategoryScale,
      LinearScale,
      PointElement,
      LineElement,
      BarElement,
      LineController,
      BarController,
      Title,
      Tooltip,
      Legend,
      Filler,
    } = chartModule;
    Chart.register(
      CategoryScale,
      LinearScale,
      PointElement,
      LineElement,
      BarElement,
      LineController,
      BarController,
      Title,
      Tooltip,
      Legend,
      Filler,
    );
  }
  return chartModule;
}

export async function createChart(
  canvas: HTMLCanvasElement,
  config: ChartConfiguration,
): Promise<ChartType> {
  const { Chart } = await getChartJs();
  return new Chart(canvas, config);
}

export type { ChartType, ChartConfiguration };

/** Couleurs des graphiques, issues de la charte commune. */
export const COULEURS_GRAPHIQUE = {
  salaire: get('color.chart.2') as string,
  inflation: get('color.chart.4') as string,
  saisi: get('color.chart.3') as string,
  saisiCourant: get('color.success.text') as string,
  aSaisir: get('color.primary.soft') as string,
  aSaisirCourant: get('color.primary.default') as string,
  du: get('color.chart.2') as string,
  legende: get('color.text.muted') as string,
} as const;

/** Couleur de la charte avec une opacité (remplissage sous les courbes). */
export function transparence(couleur: string, alpha: number): string {
  const [r, g, b] = parseColor(couleur);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
