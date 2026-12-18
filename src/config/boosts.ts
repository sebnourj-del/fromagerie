import type { Rarete } from './managers.ts';

export const BOOSTS = {
  /** Multiplie les revenus. Un nouveau boost prolonge celui en cours. */
  facteur: 2,
  dureeS: 30 * 60,
  rechargeGratuitS: 4 * 3600,
  /** Production versée d'un coup par un saut dans le temps. */
  sautS: 3600,
} as const;

/** Prix en lingots, gagnés seulement avec les objectifs. */
export const PRIX_LINGOTS = {
  boost: 20,
  saut: 30,
  manager: { commun: 8, rare: 20, épique: 50, légendaire: 120 } satisfies Record<Rarete, number>,
};
