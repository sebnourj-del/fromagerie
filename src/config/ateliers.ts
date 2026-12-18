export interface ConfigAtelier {
  nom: string;
  /** Prix pour ouvrir l'atelier (0 = ouvert au départ). */
  coutDeblocage: number;
  coutBase: number;
  /** Entre 1,07 et 1,15 : multiplie le prix à chaque niveau. */
  facteurCout: number;
  /** Valeur produite par seconde et par niveau. */
  productionBase: number;
  /** Prix du premier manager commun de cet atelier. */
  coutManager: number;
  /** Durée d'une fournée, en secondes. */
  dureeCycle: number;
}

export const ATELIERS: readonly ConfigAtelier[] = [
  { nom: 'Fromage frais', coutDeblocage: 0, coutBase: 15, facteurCout: 1.15, productionBase: 2, coutManager: 20, dureeCycle: 2 },
  { nom: 'Tomme des caves', coutDeblocage: 4000, coutBase: 600, facteurCout: 1.15, productionBase: 14, coutManager: 1500, dureeCycle: 3 },
  { nom: 'Bleu qui pique', coutDeblocage: 150000, coutBase: 20000, facteurCout: 1.15, productionBase: 95, coutManager: 50000, dureeCycle: 4 },
];
