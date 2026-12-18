import type { Metier } from './managers.ts';

export type BonusPalier = 'production' | 'travailleur' | 'vitesse';

export const PALIERS = {
  /** Premiers paliers, puis un palier tous les `pas` niveaux : 10, 25, 50, 100, 200, 300… */
  premiers: [10, 25, 50],
  pas: 100,
  /** Multiplicateur des bonus « production » et « vitesse ». */
  facteur: 2,
  /** Bonus donnés à tour de rôle par chaque métier. */
  bonus: {
    ateliers: ['production'],
    transport: ['travailleur', 'vitesse'],
    vente: ['travailleur', 'vitesse'],
  } satisfies Record<Metier, BonusPalier[]>,
};
