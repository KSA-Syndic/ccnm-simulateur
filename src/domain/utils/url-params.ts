export interface URLParamsResult {
  accord: string | null;
  bgcolor: string | null;
  iframe: boolean;
}

export function mergeLocationSearchAndHashSearch(search: string, hash: string): URLSearchParams {
  const merged = new URLSearchParams(search);
  const q = hash.indexOf('?');
  if (q >= 0) {
    new URLSearchParams(hash.slice(q + 1)).forEach((val, key) => {
      merged.set(key, val);
    });
  }
  return merged;
}

/**
 * When the query contains `bgcolor=#hex` without encoding, the browser puts `#hex` in the
 * fragment and `bgcolor` is empty. If the hash is only `#RGB` or `#RRGGBB`, treat it as the color.
 */
export function parseBareHexHashAsBgcolor(hash: string): string | null {
  if (!hash || hash.length < 2) return null;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hash) ? hash : null;
}

/** Paramètres d'URL du simulateur (`accord`, `bgcolor`, `iframe`). */
export function parseURLParams(location: {
  search: string;
  hash: string;
  inIframe: boolean;
}): URLParamsResult {
  const params = mergeLocationSearchAndHashSearch(location.search, location.hash);
  const rawBg = params.get('bgcolor');
  const bgcolorFromQuery = rawBg && rawBg.trim() !== '' ? rawBg : null;

  return {
    accord: params.get('accord'),
    bgcolor: bgcolorFromQuery ?? parseBareHexHashAsBgcolor(location.hash),
    iframe: params.get('iframe') === 'true' || location.inIframe,
  };
}
