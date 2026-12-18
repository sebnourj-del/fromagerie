export type IdCave = 'selection' | 'memoire' | 'terroir' | 'renommee';

export interface ConfigCave {
  id: IdCave;
  nom: string;
  /** Prix du premier niveau en meules affinées, multiplié par `facteur` à chaque niveau. */
  cout: number;
  facteur: number;
  max: number;
}

/** Le second prestige : toutes les régions et leurs étoiles contre des meules affinées. */
export const AFFINAGE = {
  /** Affiner rapporte floor(k × (étoiles / seuil) ^ puissance) meules. */
  k: 10,
  seuil: 50000,
  /** Le seuil est multiplié par ce nombre à chaque affinage : sans cela, tout s'accélère sans fin. */
  hausse: 64,
  puissance: 0.5,
  /** Revenus en plus par meule, dans toutes les régions. */
  bonusParMeule: 0.05,
  /** Lingots offerts à chaque affinage. */
  lingots: 50,
} as const;

/** Améliorations permanentes : même l'affinage ne les efface pas. */
export const CAVE: readonly ConfigCave[] = [
  { id: 'memoire', nom: 'Recettes retenues', cout: 2, facteur: 2.2, max: 6 },
  { id: 'selection', nom: 'Lait d’exception', cout: 3, facteur: 1.6, max: 20 },
  { id: 'terroir', nom: 'Force du terroir', cout: 3, facteur: 1.8, max: 10 },
  { id: 'renommee', nom: 'Renommée', cout: 4, facteur: 3, max: 5 },
];

/** Effet de chaque niveau de la cave. */
export const EFFETS_CAVE = {
  /** Étoiles en plus à chaque vente. */
  selection: 0.1,
  /** Niveaux d'améliorations d'étoiles gardés après un affinage. */
  memoire: 2,
  /** Force en plus pour la règle de chaque région. */
  terroir: 0.1,
  /** Les étoiles demandées par les régions sont divisées par ce nombre. */
  renommee: 2.5,
} as const;
