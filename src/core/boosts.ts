import { BOOSTS, PRIX_LINGOTS } from '../config/boosts.ts';
import { noter } from './defis.ts';
import type { Etat } from './etat.ts';
import { crediter, debits } from './formules.ts';
import type { Decimal } from './nombres.ts';

/** Dépense des lingots. Sans effet s'il en manque. */
export function payerEnLingots(etat: Etat, prix: number): boolean {
  if (etat.lingots < prix) return false;
  etat.lingots -= prix;
  return true;
}

export function prendreBoostGratuit(etat: Etat): boolean {
  if (etat.rechargeBoost > 0) return false;
  etat.rechargeBoost = BOOSTS.rechargeGratuitS;
  etat.boost += BOOSTS.dureeS;
  noter(etat, 'boosts');
  return true;
}

/** Vrai quand le joueur pourrait doubler ses revenus avec ses lingots, et ne le fait pas. */
export const boostConseille = (etat: Etat): boolean => etat.boost <= 0 && etat.lingots >= PRIX_LINGOTS.boost;

export function acheterBoost(etat: Etat): boolean {
  if (!payerEnLingots(etat, PRIX_LINGOTS.boost)) return false;
  etat.boost += BOOSTS.dureeS;
  noter(etat, 'boosts');
  return true;
}

/** Ce que verserait un saut maintenant : le revenu automatique, sans boost ni capacité. */
export function gainsDuSaut(etat: Etat): Decimal {
  return debits(etat, { seulementAuto: true, capacites: false, boost: false }).revenu.mul(BOOSTS.sautS);
}

/** Verse une heure de production d'un coup. Refusé si rien ne tourne tout seul. */
export function sauterDansLeTemps(etat: Etat): Decimal | null {
  const gains = gainsDuSaut(etat);
  if (gains.lte(0) || !payerEnLingots(etat, PRIX_LINGOTS.saut)) return null;
  crediter(etat, gains);
  return gains;
}
