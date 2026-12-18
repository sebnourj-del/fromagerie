/** Réglages généraux du jeu. */
export const REGLES = {
  ticksParSeconde: 10,
  /** Une pause plus courte est rejouée en accéléré ; au-delà, c'est la formule hors ligne. */
  rattrapageMaxS: 60,
  sauvegardeToutesLesS: 10,
  piecesDepart: 0,
} as const;

export const HORS_LIGNE = {
  /** Temps compté au maximum. La boutique de prestige (J4) le montera jusqu'à 24 h. */
  plafondS: 2 * 3600,
  /** En dessous, un simple message remplace la fenêtre de retour. */
  fenetreMinS: 5 * 60,
  /** Attente entre deux « Doubler » gratuits. */
  rechargeDoublerS: 4 * 3600,
} as const;
