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
  { nom: 'Fromage frais', coutDeblocage: 0, coutBase: 8, facteurCout: 1.1, productionBase: 2, coutManager: 20, dureeCycle: 2 },
  { nom: 'Tomme des caves', coutDeblocage: 600, coutBase: 110, facteurCout: 1.1, productionBase: 14, coutManager: 400, dureeCycle: 3 },
  { nom: 'Bleu qui pique', coutDeblocage: 7500, coutBase: 1300, facteurCout: 1.1, productionBase: 95, coutManager: 6000, dureeCycle: 4 },
];
