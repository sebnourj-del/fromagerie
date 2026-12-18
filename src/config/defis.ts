/** Ce qu'un défi du jour peut compter. */
export type TypeDefi = 'livraisons' | 'niveaux' | 'capacites' | 'recrutements' | 'boosts' | 'voyages' | 'ventes';

export interface ConfigDefi {
  type: TypeDefi;
  /** Quantité demandée pour un défi facile, moyen puis difficile. `null` : jamais proposé à cette place. */
  valeurs: readonly [number | null, number | null, number | null];
}

export const DEFIS = {
  /** Récompense des défis facile, moyen et difficile. */
  lingots: [5, 8, 12],
  /** Trois défis réussis donnent un tampon ; une carte pleine paie ce bonus. Les tampons n'expirent jamais. */
  tampons: 7,
  lingotsCarte: 50,
} as const;

export const TYPES_DEFIS: readonly ConfigDefi[] = [
  { type: 'livraisons', valeurs: [60, 200, 400] },
  { type: 'niveaux', valeurs: [80, 200, 400] },
  { type: 'capacites', valeurs: [6, 15, 30] },
  { type: 'recrutements', valeurs: [3, 6, 12] },
  { type: 'boosts', valeurs: [1, 2, null] },
  { type: 'voyages', valeurs: [2, 3, 5] },
  { type: 'ventes', valeurs: [null, 1, 2] },
];
