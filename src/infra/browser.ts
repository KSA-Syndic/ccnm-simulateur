import { parseURLParams, type URLParamsResult } from '@/domain/utils/url-params';
import { fileDateStamp } from '@/domain/utils/date';

/** Paramètres d'URL de la page courante. */
export function readURLParams(): URLParamsResult {
  return parseURLParams({
    search: window.location.search,
    hash: window.location.hash,
    inIframe: window.self !== window.top,
  });
}

/** Lettre Word (HTML Office) téléchargée en `.doc`, ouverte par Word et LibreOffice. */
export function downloadWordDocument(html: string, basename = 'mise_en_demeure'): void {
  const stamp = fileDateStamp();
  const trimmed = html.trim();
  const payload = trimmed.startsWith('\ufeff') ? trimmed : `\ufeff${trimmed}`;
  const blob = new Blob([payload], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${basename}_${stamp}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);
}
