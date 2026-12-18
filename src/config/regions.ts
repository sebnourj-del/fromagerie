export type IdRegion = 'vallon' | 'montagne' | 'mer' | 'volcan' | 'lune';

export interface ConfigRegion {
  id: IdRegion;
  nom: string;
  /** Étoiles gagnées au total, toutes régions comprises, pour pouvoir s'y installer. */
  etoilesRequises: number;
  /** Multiplie le prix de vente du fromage dans cette région. */
  multiplicateur: number;
  /** Vendre ici rapporte floor(k × sqrt(gains de la partie / seuil)) étoiles. */
  k: number;
  seuil: number;
  /** Revenus en plus apportés par les `k` étoiles d'une première vente : `bonus / k` par étoile. */
  bonus: number;
}

/** Dans l'ordre du voyage. La première est ouverte au départ. */
export const REGIONS: readonly ConfigRegion[] = [
  { id: 'vallon', nom: 'Le Vallon', etoilesRequises: 0, multiplicateur: 1, k: 5, seuil: 4e7, bonus: 0.2 },
  { id: 'montagne', nom: 'La Montagne', etoilesRequises: 5, multiplicateur: 3, k: 15, seuil: 4.5e10, bonus: 0.5 },
  { id: 'mer', nom: 'Le Bord de mer', etoilesRequises: 120, multiplicateur: 10, k: 120, seuil: 1.2e12, bonus: 0.5 },
  { id: 'volcan', nom: 'Le Volcan', etoilesRequises: 2000, multiplicateur: 40, k: 2000, seuil: 9e13, bonus: 0.5 },
  { id: 'lune', nom: 'La Lune', etoilesRequises: 16000, multiplicateur: 200, k: 40000, seuil: 6e15, bonus: 0.5 },
];

/** La règle qui rend chaque région différente à jouer. */
export const REGLES_REGIONS = {
  /** Boule de neige : prix en plus par vente d'affilée, jusqu'au maximum. Elle fond en cas d'absence. */
  montagne: { parVente: 0.02, max: 1 },
  /** Marées : pendant les `hauteS` dernières secondes de chaque période, le prix est multiplié. */
  mer: { periodeS: 180, hauteS: 60, prix: 2 },
  /** Éruption déclenchée par le joueur : elle multiplie la cadence des ateliers. */
  volcan: { cadence: 3, dureeS: 30, rechargeS: 180 },
  /** Faible gravité : monte-charge plus rapide, mais marché plus loin. */
  lune: { monteCharge: 3, distanceMarche: 3 },
} as const;
