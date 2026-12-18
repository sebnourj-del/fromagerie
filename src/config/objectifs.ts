export type Objectif = { lingots: number; valeur: number } & (
  | { type: 'niveau'; cible: 'transport' | 'vente' | number }
  | { type: 'ateliers' | 'gains' | 'recrutements' | 'capacites' }
);

export const OBJECTIFS_ACTIFS = 3;

/** Les objectifs arrivent dans cet ordre, trois à la fois. */
export const OBJECTIFS: readonly Objectif[] = [
  { type: 'niveau', cible: 0, valeur: 10, lingots: 3 },
  { type: 'recrutements', valeur: 1, lingots: 3 },
  { type: 'gains', valeur: 500, lingots: 3 },
  { type: 'recrutements', valeur: 3, lingots: 5 },
  { type: 'capacites', valeur: 1, lingots: 3 },
  { type: 'niveau', cible: 'transport', valeur: 25, lingots: 4 },
  { type: 'ateliers', valeur: 2, lingots: 6 },
  { type: 'niveau', cible: 'vente', valeur: 25, lingots: 4 },
  { type: 'niveau', cible: 0, valeur: 25, lingots: 5 },
  { type: 'capacites', valeur: 5, lingots: 5 },
  { type: 'niveau', cible: 1, valeur: 25, lingots: 6 },
  { type: 'gains', valeur: 1e5, lingots: 6 },
  { type: 'ateliers', valeur: 3, lingots: 8 },
  { type: 'recrutements', valeur: 8, lingots: 6 },
  { type: 'niveau', cible: 'transport', valeur: 50, lingots: 8 },
  { type: 'niveau', cible: 'vente', valeur: 50, lingots: 8 },
  { type: 'niveau', cible: 2, valeur: 10, lingots: 8 },
  { type: 'niveau', cible: 0, valeur: 50, lingots: 8 },
  { type: 'capacites', valeur: 15, lingots: 8 },
  { type: 'niveau', cible: 1, valeur: 50, lingots: 10 },
  { type: 'gains', valeur: 1e7, lingots: 10 },
  { type: 'niveau', cible: 2, valeur: 25, lingots: 10 },
  { type: 'recrutements', valeur: 15, lingots: 10 },
  { type: 'niveau', cible: 2, valeur: 50, lingots: 12 },
  { type: 'capacites', valeur: 40, lingots: 10 },
  { type: 'niveau', cible: 0, valeur: 100, lingots: 12 },
  { type: 'niveau', cible: 'transport', valeur: 100, lingots: 12 },
  { type: 'niveau', cible: 'vente', valeur: 100, lingots: 12 },
  { type: 'niveau', cible: 1, valeur: 100, lingots: 12 },
  { type: 'niveau', cible: 2, valeur: 100, lingots: 15 },
];

/** Une fois la liste finie, des objectifs de plus en plus hauts se répètent sans fin. */
export function objectifSansFin(rang: number, nombreAteliers: number): Objectif {
  const tour = Math.floor(rang / (nombreAteliers + 2));
  const place = rang % (nombreAteliers + 2);
  if (place < nombreAteliers) return { type: 'niveau', cible: place, valeur: 150 + 50 * tour, lingots: 15 };
  if (place === nombreAteliers) return { type: 'gains', valeur: 10 ** Math.min(300, 9 + 2 * tour), lingots: 15 };
  return { type: 'capacites', valeur: 60 + 25 * tour, lingots: 15 };
}
