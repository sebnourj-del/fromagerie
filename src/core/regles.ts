import { REGLES_REGIONS } from '../config/regions.ts';
import { forceTerroir } from './cave.ts';
import type { Cible, Etat } from './etat.ts';

/** La règle propre à chaque région. Le Vallon n'en a pas : on y apprend le jeu. */

const { montagne, mer, volcan, lune } = REGLES_REGIONS;

/** Bonus de prix de la boule de neige : 0,34 = +34 %. */
export const bonusNeige = (etat: Etat): number => Math.min(montagne.max, etat.neige * montagne.parVente) * forceTerroir(etat);

export const neigeMax = (etat: Etat): number => montagne.max * forceTerroir(etat);
export const prixMaree = (etat: Etat): number => 1 + (mer.prix - 1) * forceTerroir(etat);
export const cadenceEruption = (etat: Etat): number => 1 + (volcan.cadence - 1) * forceTerroir(etat);

export interface Maree {
  haute: boolean;
  /** Secondes depuis le dernier changement, et avant le prochain. */
  depuis: number;
  reste: number;
}

/** La marée suit le temps de jeu : basse d'abord, puis haute. */
export function maree({ tempsJeu }: Etat): Maree {
  const temps = tempsJeu % mer.periodeS;
  const basse = mer.periodeS - mer.hauteS;
  return temps < basse
    ? { haute: false, depuis: temps, reste: basse - temps }
    : { haute: true, depuis: temps - basse, reste: mer.periodeS - temps };
}

/** Ce que la région change au prix de vente en ce moment. Rien de tout cela ne joue en l'absence du joueur. */
export function prixDuMoment(etat: Etat): number {
  if (etat.region === 'montagne') return 1 + bonusNeige(etat);
  if (etat.region === 'mer' && maree(etat).haute) return prixMaree(etat);
  return 1;
}

/** Cadence en plus pendant une éruption, ateliers seulement. */
export const cadenceDuMoment = (etat: Etat, cible: Cible): number =>
  etat.region === 'volcan' && etat.eruption > 0 && typeof cible === 'number' ? cadenceEruption(etat) : 1;

/** Gravité de la Lune : elle joue tout le temps, même en l'absence du joueur. */
export function vitesseDeLaRegion(etat: Etat, cible: Cible): number {
  if (etat.region !== 'lune' || typeof cible === 'number') return 1;
  const force = forceTerroir(etat);
  return cible === 'transport' ? lune.monteCharge * force : force / lune.distanceMarche;
}

/** À chaque vente en Montagne, la boule grossit. */
export function apresVente(etat: Etat): void {
  if (etat.region === 'montagne' && etat.neige * montagne.parVente < montagne.max) etat.neige++;
}

export function declencherEruption(etat: Etat): boolean {
  if (etat.region !== 'volcan' || etat.rechargeEruption > 0) return false;
  etat.eruption = volcan.dureeS;
  etat.rechargeEruption = volcan.rechargeS;
  return true;
}

/** Absence, voyage ou vente de la fromagerie : la boule fond et l'éruption s'arrête. */
export function calmerRegion(etat: Etat): void {
  etat.neige = 0;
  etat.eruption = 0;
}
