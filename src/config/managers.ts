/** Les managers sont propres à un métier, et recrutés séparément pour chaque étape. */
export type Metier = 'ateliers' | 'transport' | 'vente';
export type Rarete = 'commun' | 'rare' | 'épique' | 'légendaire';

/** Bonus permanent tant que le manager est en poste. `valeur` s'ajoute à chaque niveau. */
export interface Passif {
  type: 'production' | 'vitesse' | 'force' | 'cout';
  valeur: number;
}

/** Coup de pouce à déclencher. Durées en secondes ; la recharge part du déclenchement. */
export interface Capacite {
  type: 'cadence' | 'cout';
  facteur: number;
  duree: number;
  recharge: number;
}

export interface ConfigManager {
  id: string;
  nom: string;
  metier: Metier;
  rarete: Rarete;
  passif: Passif;
  capacite: Capacite;
  couleur: string;
}

const MIN = 60;
const DOUBLE: Capacite = { type: 'cadence', facteur: 2, duree: 2 * MIN, recharge: 15 * MIN };
const TRIPLE: Capacite = { type: 'cadence', facteur: 3, duree: 3 * MIN, recharge: 20 * MIN };
const SOLDES: Capacite = { type: 'cout', facteur: 2, duree: 1 * MIN, recharge: 30 * MIN };
const TURBO: Capacite = { type: 'cadence', facteur: 5, duree: 5 * MIN, recharge: 30 * MIN };

export const MANAGERS: readonly ConfigManager[] = [
  { id: 'caillette', nom: 'Gaston Caillette', metier: 'ateliers', rarete: 'commun', passif: { type: 'production', valeur: 0.1 }, capacite: DOUBLE, couleur: '#3fa9f5' },
  { id: 'presure', nom: 'Berthe Présure', metier: 'ateliers', rarete: 'rare', passif: { type: 'cout', valeur: 0.25 }, capacite: TRIPLE, couleur: '#ff6b57' },
  { id: 'affinage', nom: 'Anselme Affinage', metier: 'ateliers', rarete: 'épique', passif: { type: 'production', valeur: 0.6 }, capacite: SOLDES, couleur: '#35a52c' },
  { id: 'rocaille', nom: 'Madame Rocaille', metier: 'ateliers', rarete: 'légendaire', passif: { type: 'production', valeur: 1.5 }, capacite: TURBO, couleur: '#8d5be0' },

  { id: 'poulie', nom: 'Lulu Lapoulie', metier: 'transport', rarete: 'commun', passif: { type: 'force', valeur: 0.1 }, capacite: DOUBLE, couleur: '#ff9f2e' },
  { id: 'treuil', nom: 'Marcel Dutreuil', metier: 'transport', rarete: 'rare', passif: { type: 'cout', valeur: 0.25 }, capacite: TRIPLE, couleur: '#2fb3a0' },
  { id: 'contrepoids', nom: 'Odile Contrepoids', metier: 'transport', rarete: 'épique', passif: { type: 'vitesse', valeur: 0.6 }, capacite: SOLDES, couleur: '#e2353f' },
  { id: 'grandcable', nom: 'Zéphyr Grandcâble', metier: 'transport', rarete: 'légendaire', passif: { type: 'force', valeur: 1.5 }, capacite: TURBO, couleur: '#3a6fe0' },

  { id: 'cageot', nom: 'Nino Cageot', metier: 'vente', rarete: 'commun', passif: { type: 'force', valeur: 0.1 }, capacite: DOUBLE, couleur: '#6cc04a' },
  { id: 'klaxon', nom: 'Paulette Klaxon', metier: 'vente', rarete: 'rare', passif: { type: 'cout', valeur: 0.25 }, capacite: TRIPLE, couleur: '#ff7db0' },
  { id: 'balance', nom: 'Roger Labalance', metier: 'vente', rarete: 'épique', passif: { type: 'vitesse', valeur: 0.6 }, capacite: SOLDES, couleur: '#3fa9f5' },
  { id: 'croute', nom: 'La Marquise de Croûte', metier: 'vente', rarete: 'légendaire', passif: { type: 'force', valeur: 1.5 }, capacite: TURBO, couleur: '#d93a8a' },
];

export const RECRUTEMENT = {
  /**
   * Multiplie le prix de base de l'étape selon la rareté. L'écart est grand exprès : si les légendaires
   * étaient abordables d'entrée, leurs capacités couvriraient à elles seules les parties d'après-prestige.
   */
  prixRarete: { commun: 1, rare: 20, épique: 1000, légendaire: 1e5 } satisfies Record<Rarete, number>,
  /** Multiplie le prix après chaque recrutement dans la même étape. */
  facteur: 3,
  /** Les trois candidats visibles, tour après tour. Aucun hasard : l'ordre est fixe. */
  tours: [
    ['commun', 'rare', 'épique'],
    ['commun', 'rare', 'légendaire'],
    ['commun', 'épique', 'légendaire'],
    ['rare', 'épique', 'légendaire'],
  ] satisfies Rarete[][],
};
