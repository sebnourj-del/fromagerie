import type { Metier } from '../config/managers.ts';
import { PALIERS, type BonusPalier } from '../config/paliers.ts';

/** Nombre de paliers franchis au niveau donné. */
export function paliersFranchis(niveau: number): number {
  return PALIERS.premiers.filter((p) => p <= niveau).length + Math.floor(niveau / PALIERS.pas);
}

/** Niveau du palier numéro `rang` (0 = le premier). */
export function niveauDuPalier(rang: number): number {
  return PALIERS.premiers[rang] ?? (rang - PALIERS.premiers.length + 1) * PALIERS.pas;
}

export function bonusDuPalier(metier: Metier, rang: number): BonusPalier {
  const tour: readonly BonusPalier[] = PALIERS.bonus[metier];
  return tour[rang % tour.length]!;
}

/** Combien de fois chaque bonus a été obtenu. */
export function bonusObtenus(metier: Metier, niveau: number): Record<BonusPalier, number> {
  const total: Record<BonusPalier, number> = { production: 0, travailleur: 0, vitesse: 0 };
  const tour: readonly BonusPalier[] = PALIERS.bonus[metier];
  const franchis = paliersFranchis(niveau);
  tour.forEach((bonus, i) => { total[bonus] += Math.max(0, Math.ceil((franchis - i) / tour.length)); });
  return total;
}

export interface ProchainPalier {
  niveau: number;
  bonus: BonusPalier;
  /** Avancement depuis le palier précédent, de 0 à 1. */
  avance: number;
}

export function prochainPalier(metier: Metier, niveau: number): ProchainPalier {
  const rang = paliersFranchis(niveau);
  const depart = rang === 0 ? 0 : niveauDuPalier(rang - 1);
  const arrivee = niveauDuPalier(rang);
  return { niveau: arrivee, bonus: bonusDuPalier(metier, rang), avance: (niveau - depart) / (arrivee - depart) };
}
