/** Le monte-charge et la camionnette suivent le même modèle : charger, rouler, décharger. */
export interface ConfigNavette {
  nom: string;
  coutBase: number;
  facteurCout: number;
  /** Prix du premier manager commun. */
  coutManager: number;
  /** Valeur transportée par travailleur au niveau 1. */
  capaciteBase: number;
  /** Valeur chargée par seconde et par travailleur au niveau 1. */
  chargementBase: number;
  /** Multiplie la capacité et le chargement à chaque niveau. */
  croissance: number;
  /** Cases parcourues par seconde. */
  vitesse: number;
  travailleurs: number;
  /** Cases par étage (monte-charge) ou jusqu'au marché (camionnette). */
  distance: number;
}

export const TRANSPORT: ConfigNavette = {
  nom: 'Monte-charge', coutManager: 40,
  coutBase: 18, facteurCout: 1.15, capaciteBase: 20, chargementBase: 20,
  croissance: 1.1, vitesse: 2, travailleurs: 1, distance: 2,
};

export const VENTE: ConfigNavette = {
  nom: 'Camionnette', coutManager: 60,
  coutBase: 18, facteurCout: 1.15, capaciteBase: 20, chargementBase: 20,
  croissance: 1.1, vitesse: 2, travailleurs: 1, distance: 3,
};
