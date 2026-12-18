export const PRESTIGE = {
  /**
   * Bonus de revenus apporté par les `k` étoiles d'une première vente, donc `bonusParVente / k` par étoile
   * (+10 % au Vallon). Les régions lointaines donnent plus d'étoiles sans que leur rythme s'emballe.
   */
  bonusParVente: 0.5,
};

export type IdAmelioration = 'ventes' | 'prix' | 'equipe' | 'caisse' | 'horsLigne';

export interface ConfigAmelioration {
  id: IdAmelioration;
  nom: string;
  /** Prix du premier niveau en étoiles, multiplié par `facteur` à chaque niveau. */
  cout: number;
  facteur: number;
  max: number;
}

export const AMELIORATIONS: readonly ConfigAmelioration[] = [
  { id: 'equipe', nom: 'Équipe de départ', cout: 2, facteur: 1.6, max: 12 },
  { id: 'caisse', nom: 'Caisse de départ', cout: 2, facteur: 2.5, max: 10 },
  { id: 'prix', nom: 'Bons fournisseurs', cout: 3, facteur: 2, max: 10 },
  { id: 'ventes', nom: 'Label du terroir', cout: 4, facteur: 2.2, max: 50 },
  { id: 'horsLigne', nom: 'Souris de nuit', cout: 3, facteur: 2.5, max: 5 },
];

/** Effet de chaque amélioration selon son niveau. */
export const EFFETS_ETOILES = {
  /** Revenus en plus par niveau. */
  ventes: 0.1,
  /** Le prix des niveaux est divisé par 1 + cette valeur par niveau. */
  prix: 0.05,
  /** Pièces en poche au départ, puis multiplicateur par niveau. */
  caisse: { base: 500, facteur: 4 },
  /** Plafond hors ligne en heures, du niveau 0 au niveau 5. */
  horsLigneH: [2, 4, 8, 12, 18, 24],
} as const;
