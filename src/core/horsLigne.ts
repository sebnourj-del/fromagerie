import { BOOSTS } from '../config/boosts.ts';
import { HORS_LIGNE } from '../config/regles.ts';
import { etapeDe, toutesLesCibles, type Etat } from './etat.ts';
import { plafondHorsLigneS } from './etoiles.ts';
import { crediter, debits } from './formules.ts';
import { avancerMinuteries, estAutomatique } from './managers.ts';
import type { Decimal } from './nombres.ts';
import { calmerRegion } from './regles.ts';

export interface Retour {
  /** Durée réelle de l'absence, puis durée payée après le plafond. */
  absence: number;
  comptees: number;
  gains: Decimal;
  /** Faux s'il manque au moins un manager dans la chaîne. */
  equipeComplete: boolean;
}

/** Secondes écoulées depuis le dernier calcul. Une horloge reculée donne 0. */
export function tempsEcoule(etat: Etat, maintenant: number): number {
  if (etat.derniereVisite <= 0) return 0;
  return Math.max(0, (maintenant - etat.derniereVisite) / 1000);
}

/** Paie une absence : temps borné × revenu des seules étapes qui ont un manager. Le boost en cours compte. */
export function payerAbsence(etat: Etat, absence: number): Retour {
  const comptees = Math.min(Math.max(0, absence), plafondHorsLigneS(etat));
  const { revenu } = debits(etat, { seulementAuto: true, capacites: false, boost: false });
  const gains = revenu.mul(comptees + Math.min(comptees, etat.boost) * (BOOSTS.facteur - 1));
  const cibles = toutesLesCibles(etat);
  crediter(etat, gains);
  avancerMinuteries(etat, Math.max(0, absence));
  calmerRegion(etat);
  return { absence, comptees, gains, equipeComplete: cibles.every((c) => estAutomatique(etapeDe(etat, c))) };
}

/** Le bouton gratuit « Doubler » : verse les gains une seconde fois, puis se recharge. */
export function doubler(etat: Etat, retour: Retour): boolean {
  if (etat.rechargeDoubler > 0) return false;
  crediter(etat, retour.gains);
  etat.rechargeDoubler = HORS_LIGNE.rechargeDoublerS;
  return true;
}
