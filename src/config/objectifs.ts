export type Objectif = { lingots: number; valeur: number } & (
  | { type: 'niveau'; cible: 'transport' | 'vente' | number }
  | { type: 'ateliers' | 'gains' | 'recrutements' | 'capacites' | 'prestiges' | 'regions' }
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
  { type: 'ateliers', valeur: 5, lingots: 10 },
  { type: 'recrutements', valeur: 15, lingots: 10 },
  { type: 'niveau', cible: 2, valeur: 50, lingots: 12 },
  { type: 'prestiges', valeur: 1, lingots: 25 },
  { type: 'regions', valeur: 2, lingots: 20 },
  { type: 'ateliers', valeur: 7, lingots: 12 },
  { type: 'capacites', valeur: 40, lingots: 10 },
  { type: 'niveau', cible: 0, valeur: 100, lingots: 12 },
  { type: 'niveau', cible: 'transport', valeur: 100, lingots: 12 },
  { type: 'niveau', cible: 'vente', valeur: 100, lingots: 12 },
  { type: 'niveau', cible: 1, valeur: 100, lingots: 12 },
  { type: 'recrutements', valeur: 40, lingots: 12 },
  { type: 'ateliers', valeur: 10, lingots: 15 },
  { type: 'prestiges', valeur: 3, lingots: 25 },
  { type: 'niveau', cible: 2, valeur: 100, lingots: 15 },
  { type: 'ateliers', valeur: 13, lingots: 15 },
  { type: 'prestiges', valeur: 6, lingots: 30 },
  { type: 'recrutements', valeur: 100, lingots: 15 },
  { type: 'ateliers', valeur: 16, lingots: 20 },
  { type: 'prestiges', valeur: 10, lingots: 40 },
  { type: 'regions', valeur: 3, lingots: 30 },
  { type: 'regions', valeur: 4, lingots: 40 },
  { type: 'regions', valeur: 5, lingots: 50 },
];

const SUITE = ['niveau', 'capacites', 'niveau', 'gains', 'niveau', 'recrutements', 'prestiges'] as const;
/** Étapes visées à tour de rôle par les objectifs de niveau. */
const CIBLES = [0, 'transport', 1, 'vente', 2] as const;

/** Une fois la liste finie, des objectifs de plus en plus hauts se répètent sans fin. */
export function objectifSansFin(rang: number): Objectif {
  const tour = Math.floor(rang / SUITE.length);
  const place = rang % SUITE.length;
  const type = SUITE[place]!;
  const lingots = 15;
  if (type === 'capacites') return { type, valeur: 60 + 25 * tour, lingots };
  if (type === 'gains') return { type, valeur: 10 ** Math.min(300, 9 + 2 * tour), lingots };
  if (type === 'recrutements') return { type, valeur: 150 + 50 * tour, lingots };
  if (type === 'prestiges') return { type, valeur: 12 + 2 * tour, lingots: 30 };
  const numero = 3 * tour + place / 2;
  return { type, cible: CIBLES[numero % CIBLES.length]!, valeur: 150 + 50 * Math.floor(numero / CIBLES.length), lingots };
}
