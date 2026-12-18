/** Réglages généraux du jeu. */
export const REGLES = {
  ticksParSeconde: 10,
  /** Une pause plus courte est rejouée en accéléré ; au-delà, c'est la formule hors ligne. */
  rattrapageMaxS: 60,
  sauvegardeToutesLesS: 10,
  piecesDepart: 0,
} as const;

export const HORS_LIGNE = {
  /** En dessous, un simple message remplace la fenêtre de retour. */
  fenetreMinS: 5 * 60,
  /** Attente entre deux « Doubler » gratuits. */
  rechargeDoublerS: 4 * 3600,
} as const;
