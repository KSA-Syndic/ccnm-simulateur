/** Écran étroit (téléphone) : mise en page compacte de la courbe et du bloc de saisie. */
export function estPetitEcran(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(PETIT_ECRAN).matches;
}

export const PETIT_ECRAN = '(max-width: 768px)';
