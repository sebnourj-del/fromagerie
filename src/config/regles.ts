/** Réglages généraux du jeu. */
export const REGLES = {
  ticksParSeconde: 10,
  /** Au-delà, le temps passé en arrière-plan est ignoré (les gains hors ligne arrivent en J2). */
  rattrapageMaxS: 60,
  sauvegardeToutesLesS: 10,
  piecesDepart: 0,
  /** J1 : il n'y a pas encore de managers, donc chaque étape tourne toute seule. */
  automatiqueAuDepart: true,
} as const;
