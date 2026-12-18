import { AFFINAGE } from '../config/affinage.ts';
import { AMELIORATIONS } from '../config/prestige.ts';
import { niveauxRetenus } from './cave.ts';
import type { Etat } from './etat.ts';
import { etoilesTotales } from './etoiles.ts';
import { placerEquipeDeDepart } from './managers.ts';
import { Decimal } from './nombres.ts';
import { partieDeDepart } from './prestige.ts';
import { calmerRegion } from './regles.ts';

/** Étoiles demandées pour le prochain affinage. */
export const seuilAffinage = (affinages: number): Decimal => Decimal.pow(AFFINAGE.hausse, affinages).mul(AFFINAGE.seuil).round();

/** Meules gagnées pour ce total d'étoiles. Rien sous le seuil. */
export function meulesPour(etoiles: Decimal, affinages: number): Decimal {
  const { k, puissance } = AFFINAGE;
  const seuil = seuilAffinage(affinages);
  if (etoiles.lt(seuil)) return new Decimal(0);
  return etoiles.div(seuil).pow(puissance).mul(k).add(1e-9).floor();
}

export const meulesPossibles = (etat: Etat): Decimal => meulesPour(etoilesTotales(etat), etat.affinages);

/** Étoiles nécessaires pour obtenir ce nombre de meules. */
export function etoilesPourMeules(meules: Decimal, affinages: number): Decimal {
  const { k, puissance } = AFFINAGE;
  return Decimal.max(meules.div(k).pow(1 / puissance), 1).mul(seuilAffinage(affinages)).sub(1e-3).ceil();
}

/** L'affinage apparaît avec la moitié des étoiles demandées, et reste visible ensuite. */
export const affinageVisible = (etat: Etat): boolean =>
  etat.affinages > 0 || etoilesTotales(etat).gte(AFFINAGE.seuil / 2);

/** Remet toutes les régions à zéro contre des meules. Lingots, boosts, objectifs et cave restent. */
export function affiner(etat: Etat): Decimal {
  const gagnees = meulesPossibles(etat);
  if (gagnees.lte(0)) return gagnees;
  const retenus = niveauxRetenus(etat);
  for (const { id } of AMELIORATIONS) etat.ameliorations[id] = Math.min(etat.ameliorations[id], retenus);
  etat.region = 'vallon';
  etat.ailleurs = {};
  etat.etoilesDepensees = new Decimal(0);
  Object.assign(etat, partieDeDepart(etat, new Decimal(0)));
  etat.meules = etat.meules.add(gagnees);
  etat.affinages++;
  etat.lingots += AFFINAGE.lingots;
  calmerRegion(etat);
  placerEquipeDeDepart(etat);
  return gagnees;
}
