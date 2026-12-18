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
}

/** Dans l'ordre du voyage. La première est ouverte au départ. */
export const REGIONS: readonly ConfigRegion[] = [
  { id: 'vallon', nom: 'Le Vallon', etoilesRequises: 0, multiplicateur: 1, k: 5, seuil: 4e8 },
  { id: 'montagne', nom: 'La Montagne', etoilesRequises: 5, multiplicateur: 3, k: 15, seuil: 8e9 },
  { id: 'mer', nom: 'Le Bord de mer', etoilesRequises: 60, multiplicateur: 10, k: 120, seuil: 3e11 },
  { id: 'volcan', nom: 'Le Volcan', etoilesRequises: 600, multiplicateur: 40, k: 2000, seuil: 2.5e13 },
  { id: 'lune', nom: 'La Lune', etoilesRequises: 6000, multiplicateur: 200, k: 40000, seuil: 4e15 },
];
