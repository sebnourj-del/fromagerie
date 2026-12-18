/** La collection : une étiquette par fromage et par région. Rien n'est tiré au hasard. */
export const COLLECTION = {
  /** Niveau d'atelier à atteindre dans une région pour gagner l'étiquette de ce fromage. */
  niveau: 50,
  /** Revenus en plus par étiquette, partout et pour toujours. */
  bonusParEtiquette: 0.01,
  /** Revenus en plus pour un fromage qui a ses étiquettes de toutes les régions. */
  bonusComplet: 0.05,
  lingots: 2,
} as const;
