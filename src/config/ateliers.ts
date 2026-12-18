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

const NOMS = [
  'Fromage frais', 'Tomme des caves', 'Bleu qui pique', 'Chèvre têtue', 'Meule géante',
  'Fondue perpétuelle', 'Croûte fleurie', 'Gratin volcanique', 'Raclette turbo', 'Brebis rêveuse',
  'Pâte qui file', 'Fromage fumé', 'Lune orangée', 'Carré croustillant', 'Boule de neige',
  'Truffe noire', 'Cendré mystère', 'Fromage à trous', 'Trous sans fromage', 'Affiné cent ans',
  'Crème royale', 'Perle de lait', 'Cave gelée', 'Meule dorée', 'Fromage musical',
  'Bleu abyssal', 'Cœur coulant', 'Fromage-fusée', 'Meule quantique', 'Le Grand Fromage',
];

/** Chaque atelier vaut plus que le précédent : valeur du premier × facteur^rang. */
const ECHELLE = {
  facteurCout: 1.13,
  production: { base: 2, facteur: 7 },
  coutBase: { base: 15, facteur: 25 },
  /** À partir de ce rang, les prix montent plus vite : ce sont les ateliers des affinages. */
  rangsChers: { debut: 11, facteur: 70 },
  /** Prix d'ouverture et du premier manager, en multiples du prix de base. */
  deblocage: 8,
  manager: 2,
};

/** Garde deux chiffres significatifs, pour des prix faciles à lire. */
function arrondir(n: number): number {
  return Number(n.toPrecision(2));
}

export const ATELIERS: readonly ConfigAtelier[] = NOMS.map((nom, rang) => {
  const { rangsChers } = ECHELLE;
  const chers = Math.max(0, rang - rangsChers.debut + 1);
  const coutBase = arrondir(ECHELLE.coutBase.base * ECHELLE.coutBase.facteur ** (rang - chers) * rangsChers.facteur ** chers);
  return {
    nom,
    coutBase,
    coutDeblocage: rang === 0 ? 0 : arrondir(coutBase * ECHELLE.deblocage),
    facteurCout: ECHELLE.facteurCout,
    productionBase: arrondir(ECHELLE.production.base * ECHELLE.production.facteur ** rang),
    coutManager: arrondir(coutBase * ECHELLE.manager),
    dureeCycle: 2 + (rang % 4),
  };
});
